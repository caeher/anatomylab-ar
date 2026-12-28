import {Button} from "UIKit.lspkg/Scripts/Components/Button/Button"
import {ElementContent} from "UIKit.lspkg/Scripts/Components/Content/ElementContent"
import {addContentToElement} from "UIKit.lspkg/Scripts/Components/Content/ElementContentFactory"
import {FlexItem} from "UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexItem"
import {FlexLayout} from "UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexLayout"
import {FlexAlign, FlexDirection, FlexJustify} from "UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexTypes"
import {CanvasController} from "UIKit.lspkg/Scripts/Utility/CanvasController"
import {RoundedRectangle} from "UIKit.lspkg/Scripts/Visuals/RoundedRectangle/RoundedRectangle"
import {ExperienceStateMachine, StateChange} from "../App/ExperienceStateMachine"
import {ExperienceContext, MODE_LABELS} from "../App/ExperienceTypes"
import {AnatomyCatalogService} from "../Data/AnatomyCatalogService"
import {UIPressGuard} from "./UIPressGuard"

// Additive-display palette (design brief "Visual style").
const TEXT_COLOR = new vec4(0xf2 / 255, 0xf5 / 255, 0xf7 / 255, 1) // #F2F5F7
const BACKING_COLOR = new vec4(0x27 / 255, 0x34 / 255, 0x3d / 255, 0.88) // #27343D
const ACCENT_COLOR = new vec4(0x8c / 255, 0xf2 / 255, 0xff / 255, 1) // #8CF2FF

// Geometry (cm). Buttons >= 4 cm tall at ~1 m (brief: min 4, preferred 6 at 110 cm).
const PANEL_W = 40
const PANEL_H = 33
/** Extra height while the Reset Pose row is shown. */
const POSE_ROW_EXTRA = 4.6 + 1.1
const CONTENT_W = 37
const BUTTON_W = 11.4
const BUTTON_H = 4.6
const ROW_GAP = 1.1
const STATUS_H = 6
const CONTENT_Z = 0.3

// Placement relative to the user (cm): ~104 cm away, lower-left, below eye level.
const DOCK_FORWARD = 95
const DOCK_LEFT = 24
const DOCK_DOWN = 25
const REPOSITION_DISTANCE_CM = 150
const REPOSITION_OUT_OF_VIEW_SEC = 2
const OUT_OF_VIEW_COS = Math.cos((50 * Math.PI) / 180)

/**
 * Compact floating spatial dock: Side-by-Side / Male / Female, Regions / Bones / Reset, and
 * `Reset Pose` (only while the skeletons are posed, §8.11).
 * `Regions` and `Bones` ask the presenter to open the Regions panel or the PartsPanel, which
 * temporarily replace the dock in the same spot (never two panels at once).
 *
 * Host SceneObjects are authored in Scene.scene (Dock, Dock_Backing, Dock_Content, rows, Btn_*);
 * this script attaches the UIKit components at runtime and only emits state-machine commands.
 * Not head-locked: placed once after floor placement, repositioned only if the user walks
 * > 1.5 m away or loses sight of it for 2 s.
 */
@component
export class ControlDock extends BaseScriptComponent {
  @input
  @hint("Main camera SceneObject")
  camera: SceneObject

  @input
  @hint("Dock root (toggled as one host: backing + content)")
  dockRoot: SceneObject

  @input dockBacking: SceneObject
  @input dockContent: SceneObject
  @input statusLabel: SceneObject
  @input rowModes: SceneObject
  @input rowActions: SceneObject
  @input btnSideBySide: SceneObject
  @input btnMale: SceneObject
  @input btnFemale: SceneObject
  @input btnReset: SceneObject

  @input
  @hint("Opens the Regions panel (temporarily replaces the dock)")
  btnRegions: SceneObject

  @input
  @hint("Opens the Bones list / PartsPanel (temporarily replaces the dock)")
  btnBones: SceneObject

  @input
  @hint("Row holding Btn_ResetPose; shown only while posed")
  rowPose: SceneObject

  @input
  @hint("Returns both skeletons to the rest pose (visible only while posed)")
  btnResetPose: SceneObject

  private stateMachine: ExperienceStateMachine | null = null
  private unsubscribe: (() => void) | null = null
  private status: ElementContent | null = null
  private buttons: Button[] = []
  private built = false
  private visible = false
  private outOfViewSince = -1
  private needsPlacement = true
  private placed = false
  private replacedByPanel = false
  private regionsHandlers: Array<() => void> = []
  private bonesHandlers: Array<() => void> = []
  private backingRect: RoundedRectangle | null = null
  private column: FlexLayout | null = null
  private poseRowVisible = false

  onAwake(): void {
    this.createEvent("UpdateEvent").bind(() => this.onUpdate())
    this.createEvent("OnDestroyEvent").bind(() => this.unsubscribe?.())
  }

  /** Called once by AppBootstrap (from its OnStartEvent). */
  init(stateMachine: ExperienceStateMachine): void {
    this.stateMachine = stateMachine
    if (!this.validateInputs()) return
    this.build()
    this.unsubscribe?.()
    this.unsubscribe = stateMachine.onChange((change: StateChange) => this.onStateChange(change))
    // Let Flex measure while the dock is enabled, then apply the real visibility.
    const delayed = this.createEvent("DelayedCallbackEvent")
    delayed.bind(() => this.applyContext(stateMachine.getContext(), true))
    delayed.reset(0.15)
  }

  getStudyText(): string {
    return this.status?.text ?? ""
  }

  isVisible(): boolean {
    return this.visible
  }

  /** Subscribe to `Regions` presses (the presenter swaps in the Regions panel). */
  onRegionsPressed(handler: () => void): void {
    this.regionsHandlers.push(handler)
  }

  /** Subscribe to `Bones` presses (the presenter swaps in the PartsPanel). */
  onBonesPressed(handler: () => void): void {
    this.bonesHandlers.push(handler)
  }

  /** Btn_ResetPose shown (only while posed). */
  isResetPoseVisible(): boolean {
    return this.visible && this.poseRowVisible && !!this.btnResetPose && this.btnResetPose.isEnabledInHierarchy
  }

  /** Hide the dock while another panel temporarily replaces it (same spot, one panel at a time). */
  setReplacedByPanel(replaced: boolean): void {
    if (this.replacedByPanel === replaced) return
    this.replacedByPanel = replaced
    this.setVisible(this.placed)
  }

  /** Current dock world pose, so a replacing panel can take exactly its place. */
  getWorldPose(): {position: vec3; rotation: quat} {
    const t = this.dockRoot.getTransform()
    return {position: t.getWorldPosition(), rotation: t.getWorldRotation()}
  }

  // ---- Build -----------------------------------------------------------------

  private validateInputs(): boolean {
    const required: Array<[string, SceneObject]> = [
      ["camera", this.camera],
      ["dockRoot", this.dockRoot],
      ["dockBacking", this.dockBacking],
      ["dockContent", this.dockContent],
      ["statusLabel", this.statusLabel],
      ["rowModes", this.rowModes],
      ["rowActions", this.rowActions],
      ["btnSideBySide", this.btnSideBySide],
      ["btnMale", this.btnMale],
      ["btnFemale", this.btnFemale],
      ["btnRegions", this.btnRegions],
      ["btnBones", this.btnBones],
      ["btnReset", this.btnReset],
      ["rowPose", this.rowPose],
      ["btnResetPose", this.btnResetPose]
    ]
    const missing = required.filter(([, v]) => !v).map(([k]) => k)
    if (missing.length > 0) {
      print(`[ControlDock] ERROR: missing inputs: ${missing.join(", ")}`)
      return false
    }
    return true
  }

  private studyLabels: ElementContent[] = []
  private prompt = ""
  onStudy: (index: number) => void = () => {}

  showStudy(labels: string[], prompt: string): void {
    this.studyLabels.forEach((label, i) => label.text = labels[i])
    this.prompt = prompt
    if (this.stateMachine) this.setStatus(this.stateMachine.getContext())
  }

  private studyHost(parent: SceneObject, name: string): SceneObject {
    const host = global.scene.createSceneObject(name)
    host.layer = parent.layer
    host.setParent(parent)
    return host
  }

  private build(): void {
    if (this.built) return
    this.built = true

    // Canvas on the screen root: deterministic hierarchy sorting for the stacked layers.
    new CanvasController(this.dockRoot).ensure(new vec2(PANEL_W, PANEL_H))

    // Layer 0: single dark translucent backing.
    const backing = this.dockBacking.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle
    backing.size = new vec2(PANEL_W, PANEL_H)
    backing.cornerRadius = 1.6
    backing.backgroundColor = BACKING_COLOR
    this.backingRect = backing
    this.setLocalZ(this.dockBacking, 0)

    // Layer 1: all content lifted once toward the viewer (Flex only writes x/y).
    this.setLocalZ(this.dockContent, CONTENT_Z)
    const column = this.dockContent.createComponent(FlexLayout.getTypeName()) as FlexLayout
    column.direction = FlexDirection.Column
    column.width = CONTENT_W
    column.height = PANEL_H - 2.4
    column.justifyContent = FlexJustify.Center
    column.alignItems = FlexAlign.Center
    column.rowGap = ROW_GAP
    this.column = column

    // Status line (standalone content: explicit sizeOverride + textSize).
    const statusItem = this.statusLabel.createComponent(FlexItem.getTypeName()) as FlexItem
    statusItem.overrideWidth = CONTENT_W
    statusItem.overrideHeight = STATUS_H
    statusItem.flexShrink = 0
    this.status = addContentToElement(this.statusLabel, {
      text: "View: Side-by-Side",
      textSize: 25,
      sizeOverride: new vec2(CONTENT_W, STATUS_H)
    })
    this.status.useTextColorOverride = true
    this.status.textColorOverride = ACCENT_COLOR

    this.buildRow(this.rowModes)
    this.buildRow(this.rowActions)
    this.buildRow(this.rowPose)

    this.addButton(this.btnSideBySide, MODE_LABELS.side_by_side, () => this.stateMachine?.setMode("side_by_side"))
    this.addButton(this.btnMale, MODE_LABELS.male, () => this.stateMachine?.setMode("male"))
    this.addButton(this.btnFemale, MODE_LABELS.female, () => this.stateMachine?.setMode("female"))
    if (!this.btnRegions.enabled) this.btnRegions.enabled = true
    this.addButton(this.btnRegions, "Regions", () => {
      for (const h of this.regionsHandlers.slice()) h()
    })
    if (!this.btnBones.enabled) this.btnBones.enabled = true
    this.addButton(this.btnBones, "Bones", () => {
      for (const h of this.bonesHandlers.slice()) h()
    })
    this.addButton(this.btnReset, "Reset", () => this.stateMachine?.reset())
    this.addButton(this.btnResetPose, "Reset Pose", () => this.stateMachine?.resetPose())

    for (let r = 0; r < 2; r++) {
      const row = this.studyHost(this.dockContent, "StudyRow" + r)
      this.buildRow(row)
      for (let col = 0; col < 3; col++) {
        const i = r * 3 + col
        const host = this.studyHost(row, "StudyButton" + i)
        this.studyLabels.push(this.addButton(host, "...", () => this.onStudy(i)))
      }
      ;(row.getComponent(FlexLayout.getTypeName()) as FlexLayout).refreshChildren()
    }
    const rowLayouts = [this.rowModes, this.rowActions, this.rowPose].map(
      (o) => o.getComponent(FlexLayout.getTypeName()) as FlexLayout
    )
    for (const row of rowLayouts) row.refreshChildren()
    column.refreshChildren()
    print(`[ControlDock] built dock with ${this.buttons.length} buttons`)
  }

  private buildRow(row: SceneObject): void {
    const item = row.createComponent(FlexItem.getTypeName()) as FlexItem
    item.overrideWidth = CONTENT_W
    item.overrideHeight = BUTTON_H
    item.flexShrink = 0
    const layout = row.createComponent(FlexLayout.getTypeName()) as FlexLayout
    layout.direction = FlexDirection.Row
    layout.justifyContent = FlexJustify.Center
    layout.alignItems = FlexAlign.Center
    layout.columnGap = ROW_GAP
  }

  private addButton(host: SceneObject, label: string, onPress: () => void): ElementContent {
    const item = host.createComponent(FlexItem.getTypeName()) as FlexItem
    item.flexShrink = 0
    const button = host.createComponent(Button.getTypeName()) as Button
    button.setVariant({theme: "System3", shape: "Rectangle", style: "Secondary"})
    button.size = new vec3(BUTTON_W, BUTTON_H, 1)
    button.initialize()
    const content = addContentToElement(host, {text: label, textSize: 34})
    content.useTextColorOverride = true
    content.textColorOverride = TEXT_COLOR
    // Wire synchronously right after initialize() (UIKit lifecycle rule).
    button.onTriggerUp.add(() => {
      if (!UIPressGuard.accept()) {
        print(`[ControlDock] ${host.name} ignored (press cooldown)`)
        return
      }
      print(`[ControlDock] ${host.name} pressed`)
      onPress()
    })
    this.buttons.push(button)
    return content
  }

  // ---- State -----------------------------------------------------------------

  private onStateChange(change: StateChange): void {
    if (!change.previousContext.placed && change.context.placed) this.needsPlacement = true
    this.applyContext(change.context, false)
  }

  private applyContext(ctx: Readonly<ExperienceContext>, initial: boolean): void {
    this.placed = ctx.placed
    this.setStatus(ctx)
    this.setPoseRow(ctx.placed && ctx.posed)
    this.setVisible(ctx.placed)
    if (initial) print(`[ControlDock] initial visibility: ${this.visible}`)
  }

  private setStatus(ctx: Readonly<ExperienceContext>): void {
    if (!this.status) return
    let text = `View: ${MODE_LABELS[ctx.mode]}`
    if (ctx.regionId) {
      const label = AnatomyCatalogService.getRegionShortLabel(ctx.regionId)
      text += ` · ${label}${ctx.filterStyle === "isolate" ? " (isolated)" : ""}`
    }
    // A question and its hint occupy both lines and take priority over the view caption.
    this.status.text = this.prompt.includes("\n") ? this.prompt : this.prompt ? text + "\n" + this.prompt : text
  }

  /** Shows Btn_ResetPose only while posed; the dock grows by one row. */
  private setPoseRow(show: boolean): void {
    if (this.poseRowVisible === show && this.rowPose.enabled === show) return
    this.poseRowVisible = show
    if (this.rowPose.enabled !== show) this.rowPose.enabled = show
    const h = PANEL_H + (show ? POSE_ROW_EXTRA : 0)
    if (this.backingRect) this.backingRect.size = new vec2(PANEL_W, h)
    if (this.column) {
      this.column.height = h - 2.4
      this.column.refreshChildren()
    }
  }

  private setVisible(placed: boolean): void {
    const visible = placed && !this.replacedByPanel
    this.visible = visible
    if (visible && this.needsPlacement) {
      this.placeNearUser()
      this.needsPlacement = false
    }
    if (this.dockRoot.enabled !== visible) this.dockRoot.enabled = visible
  }

  // ---- Placement -------------------------------------------------------------

  private onUpdate(): void {
    if (!this.visible || !this.camera || !this.dockRoot) return
    const camT = this.camera.getTransform()
    const camPos = camT.getWorldPosition()
    const dockPos = this.dockRoot.getTransform().getWorldPosition()
    const horiz = Math.hypot(dockPos.x - camPos.x, dockPos.z - camPos.z)
    if (horiz > REPOSITION_DISTANCE_CM) {
      this.placeNearUser()
      return
    }
    const look = camT.getWorldRotation().multiplyVec3(new vec3(0, 0, -1))
    const toDock = dockPos.sub(camPos).normalize()
    if (look.dot(toDock) < OUT_OF_VIEW_COS) {
      if (this.outOfViewSince < 0) this.outOfViewSince = getTime()
      else if (getTime() - this.outOfViewSince > REPOSITION_OUT_OF_VIEW_SEC) this.placeNearUser()
    } else {
      this.outOfViewSince = -1
    }
  }

  private placeNearUser(): void {
    this.outOfViewSince = -1
    const camT = this.camera.getTransform()
    const camPos = camT.getWorldPosition()
    const look = camT.getWorldRotation().multiplyVec3(new vec3(0, 0, -1))
    let fwd = new vec3(look.x, 0, look.z)
    fwd = fwd.length > 1e-4 ? fwd.normalize() : new vec3(0, 0, -1)
    const right = fwd.cross(vec3.up()).normalize()
    const pos = camPos
      .add(fwd.uniformScale(DOCK_FORWARD))
      .add(right.uniformScale(-DOCK_LEFT))
      .add(new vec3(0, -DOCK_DOWN, 0))

    // Face the eye: yaw toward the camera, then tilt back so the panel is perpendicular to the gaze.
    const d = camPos.sub(pos)
    const yaw = Math.atan2(d.x, d.z)
    const pitch = Math.atan2(d.y, Math.hypot(d.x, d.z))
    const rot = quat.angleAxis(yaw, vec3.up()).multiply(quat.angleAxis(-pitch, vec3.right()))

    const t = this.dockRoot.getTransform()
    t.setWorldPosition(pos)
    t.setWorldRotation(rot)
    t.setWorldScale(vec3.one())
  }

  private setLocalZ(obj: SceneObject, z: number): void {
    const t = obj.getTransform()
    const p = t.getLocalPosition()
    t.setLocalPosition(new vec3(p.x, p.y, z))
  }
}
