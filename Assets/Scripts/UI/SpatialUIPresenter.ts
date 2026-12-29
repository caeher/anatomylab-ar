import {Button} from "UIKit.lspkg/Scripts/Components/Button/Button"
import {ElementContent} from "UIKit.lspkg/Scripts/Components/Content/ElementContent"
import {addContentToElement} from "UIKit.lspkg/Scripts/Components/Content/ElementContentFactory"
import {FlexItem} from "UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexItem"
import {FlexLayout} from "UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexLayout"
import {FlexAlign, FlexDirection, FlexJustify} from "UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexTypes"
import {CanvasController} from "UIKit.lspkg/Scripts/Utility/CanvasController"
import {RoundedRectangle} from "UIKit.lspkg/Scripts/Visuals/RoundedRectangle/RoundedRectangle"
import {ExperienceStateMachine, StateChange} from "../App/ExperienceStateMachine"
import {CardSnapshot, ExperienceContext, PartsPanelSnapshot} from "../App/ExperienceTypes"
import {AnatomyCatalogService} from "../Data/AnatomyCatalogService"
import {MovementRecord, SexKey} from "../Data/AnatomyCatalogTypes"
import {ArticulationController} from "../Skeleton/ArticulationController"
import {formatMotionRange, formatMotionValue} from "../Skeleton/PoseMath"
import {RegionAndSelectionController} from "../Skeleton/RegionAndSelectionController"
import {ControlDock} from "./ControlDock"
import {CardAction, CardMotionView, CardNavView, CARD_W, InfoCard} from "./InfoCard"
import {PartsPanel} from "./PartsPanel"
import {UIPressGuard} from "./UIPressGuard"

/** Compact movement names for the card's selector buttons (8.4 cm wide). */
const MOVEMENT_SHORT: Record<string, string> = {
  "Flexion / Extension": "Flex/Ext",
  "Abduction / Adduction": "Abd/Add",
  "Outward / Inward Rotation": "Rotation",
  "Pronation / Supination": "Pro/Sup",
  "Radial / Ulnar Deviation": "Deviation",
  "Dorsiflexion / Plantarflexion": "Dorsi/Plantar",
  "Inversion / Eversion": "Inv/Ev",
  "Open / Close": "Open",
  "Side Bend": "Side Bend"
}

const TEXT_COLOR = new vec4(0xf2 / 255, 0xf5 / 255, 0xf7 / 255, 1) // #F2F5F7
const ACCENT_COLOR = new vec4(0x8c / 255, 0xf2 / 255, 0xff / 255, 1) // #8CF2FF
const BACKING_COLOR = new vec4(0x27 / 255, 0x34 / 255, 0x3d / 255, 0.88) // #27343D

// Regions panel geometry (cm), same footprint width as the dock.
const PANEL_W = 40
const CONTENT_W = 37
const BUTTON_W = 11.4
const BUTTON_H = 4.6
const ROW_GAP = 1.1
const TITLE_H = 3.2
const PANEL_PAD = 1.2
const PANEL_H = 2 * PANEL_PAD + TITLE_H + 4 * BUTTON_H + 4 * ROW_GAP
const CONTENT_Z = 0.3

// Card placement (cm).
const CARD_DESIGN_DIST = 110
const CARD_MIN_DIST = 55
const CARD_MAX_DIST = 120
const CARD_IN_FRONT_OF_BONE = 45
const CARD_SIDE_MARGIN = 4
const BONE_HALF_WIDTH = 8
const REPLACE_CARD_MOVE_CM = 15
const LEADER_THICKNESS = 0.25

/**
 * Spatial UI presenter (docs/architecture.md §2.8):
 *  - Regions panel: 9 region buttons + Isolate / Show All / Done. Opens from the dock's `Regions`
 *    and temporarily replaces the dock in the same spot (never two panels at once).
 *    Region buttons apply the default `dim` filter and keep the panel open so `Isolate` can follow;
 *    `Isolate` hides non-members and returns to the dock; `Show All` restores all 271 units.
 *  - Exactly one info card (0 or 1 visible), next to the selected bone on the skeleton the user
 *    picked, facing the camera, with a thin leader line to the catalog anchor. Never stacked:
 *    a new selection replaces the content.
 *  - PartsPanel (`Bones`, §8.3): opens from the dock's `Bones` in the dock's place; opening one panel
 *    closes the other, so there is never more than one panel.
 *  - The card's neighbour arrows, `Whole group` and movement controls (§8.11) map to commands; the
 *    live angle readout is refreshed each frame from the ArticulationController (read only).
 * Buttons only emit state-machine commands.
 */
@component
export class SpatialUIPresenter extends BaseScriptComponent {
  @input
  @hint("Main camera SceneObject")
  camera: SceneObject

  @input dock: ControlDock
  @input selection: RegionAndSelectionController
  @input infoCard: InfoCard

  @input
  @hint("Bones list (PartsPanel); replaces the dock like the Regions panel")
  partsPanel: PartsPanel

  @input
  @hint("Thin line from the card to the bone anchor")
  leaderLine: SceneObject

  @input
  @hint("Unlit light material for the leader line")
  leaderMaterial: Material

  @input regionsPanel: SceneObject
  @input regionsBacking: SceneObject
  @input regionsContent: SceneObject
  @input regionsTitle: SceneObject
  @input regionsRow1: SceneObject
  @input regionsRow2: SceneObject
  @input regionsRow3: SceneObject
  @input regionsRowActions: SceneObject
  @input btnIsolate: SceneObject
  @input btnFullBody: SceneObject
  @input btnRegionsDone: SceneObject

  private stateMachine: ExperienceStateMachine | null = null
  private articulation: ArticulationController | null = null
  private partsOpen = false
  private unsubscribe: (() => void) | null = null
  private regionsOpen = false
  private regionsBuilt = false
  private titleContent: ElementContent | null = null
  private regionLabels = new Map<string, ElementContent>()
  private isolateLabel: ElementContent | null = null

  private cardGroupId: string | null = null
  private cardSex: SexKey | null = null
  private cardPlacedFrom: vec3 | null = null
  private leaderVisual: RenderMeshVisual | null = null

  onAwake(): void {
    this.createEvent("UpdateEvent").bind(() => this.onUpdate())
    this.createEvent("OnDestroyEvent").bind(() => this.unsubscribe?.())
  }

  /** Called once by AppBootstrap from its OnStartEvent. */
  init(stateMachine: ExperienceStateMachine, articulation: ArticulationController | null = null): void {
    this.stateMachine = stateMachine
    this.articulation = articulation
    const missing = this.missingInputs()
    if (missing.length > 0) {
      print(`[SpatialUIPresenter] ERROR: missing inputs: ${missing.join(", ")}`)
      return
    }
    this.selection.onStudyPick = id => this.identify(id)
    this.dock.onStudy = i => this.studyPress(i)
    this.renderStudy()
    this.buildRegionsPanel()
    this.buildLeader()
    this.infoCard.build()
    this.infoCard.onAction((a) => this.onCardAction(a))
    this.dock.onRegionsPressed(() => this.openRegions())
    if (this.partsPanel.init(stateMachine)) {
      this.partsPanel.hide()
      this.partsPanel.onClose(() => this.closeParts())
      this.dock.onBonesPressed(() => this.openParts())
    }
    this.unsubscribe?.()
    this.unsubscribe = stateMachine.onChange((change: StateChange) => this.onStateChange(change))
    // Let Flex measure while the hosts are enabled, then apply the real visibility.
    const delayed = this.createEvent("DelayedCallbackEvent")
    delayed.bind(() => this.apply(stateMachine.getContext()))
    delayed.reset(0.2)
  }

  // ---- Queries (LEAF snapshot) ----------------------------------------------------

  /** 0 or 1, by construction. */
  getVisibleCardCount(): number {
    return this.infoCard && this.infoCard.isVisible() ? 1 : 0
  }

  getCardTitle(): string | null {
    return this.infoCard?.isVisible() ? this.infoCard.getContent()?.title ?? null : null
  }

  getCardSubtitle(): string | null {
    return this.infoCard?.isVisible() ? this.infoCard.getContent()?.subtitle ?? null : null
  }

  /** Skeleton the card is attached to. */
  getCardSex(): SexKey | null {
    return this.getVisibleCardCount() > 0 ? this.cardSex : null
  }

  isPartsPanelOpen(): boolean {
    return this.partsOpen && !!this.partsPanel && this.partsPanel.isOpen()
  }

  getPartsPanelSnapshot(): PartsPanelSnapshot {
    if (!this.partsPanel) {
      return {open: false, level: "regions", regionId: null, setId: null, title: "", page: 0, pages: 0, items: [], selectAllVisible: false}
    }
    return this.partsPanel.getSnapshot()
  }

  getCardSnapshot(): CardSnapshot {
    const card = this.infoCard
    const visible = !!card && card.isVisible()
    const motion = visible ? card.getMotionView() : null
    const nav = visible ? card.getNavView() : null
    return {
      motionVisible: visible && card.isHostShown("Card_MotionControlRow"),
      fixedNoteVisible: visible && !!motion?.fixedNote && card.isHostShown("Card_MotionLabel"),
      motionLabel: visible ? card.getMotionLabel() : null,
      motionButtons: visible && card.isHostShown("Card_MotionSelectRow") && motion ? motion.buttons.map((b) => b.label) : [],
      playPauseLabel: visible ? card.getPlayPauseLabel() : null,
      navVisible: visible && card.isHostShown("Card_NavRow"),
      prevUnitId: nav?.prev ?? null,
      nextUnitId: nav?.next ?? null,
      selectSetVisible: visible && card.isHostShown("Btn_SelectSet")
    }
  }

  /** Stable names of the card and PartsPanel buttons (LEAF). */
  getButtonNames(): string[] {
    const names = this.infoCard ? this.infoCard.getButtonNames() : []
    return this.partsPanel ? names.concat(this.partsPanel.getButtonNames()) : names
  }

  isRegionsPanelOpen(): boolean {
    return this.regionsOpen && !!this.regionsPanel && this.regionsPanel.isEnabledInHierarchy
  }

  // ---- Regions panel --------------------------------------------------------------

  private buildRegionsPanel(): void {
    if (this.regionsBuilt) return
    this.regionsBuilt = true
    new CanvasController(this.regionsPanel).ensure(new vec2(PANEL_W, PANEL_H))

    const backing = this.regionsBacking.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle
    backing.size = new vec2(PANEL_W, PANEL_H)
    backing.cornerRadius = 1.6
    backing.backgroundColor = BACKING_COLOR
    this.setLocalZ(this.regionsBacking, 0)

    this.setLocalZ(this.regionsContent, CONTENT_Z)
    const column = this.regionsContent.createComponent(FlexLayout.getTypeName()) as FlexLayout
    column.direction = FlexDirection.Column
    column.width = CONTENT_W
    column.height = PANEL_H - 2 * PANEL_PAD
    column.justifyContent = FlexJustify.Center
    column.alignItems = FlexAlign.Center
    column.rowGap = ROW_GAP

    const titleItem = this.regionsTitle.createComponent(FlexItem.getTypeName()) as FlexItem
    titleItem.overrideWidth = CONTENT_W
    titleItem.overrideHeight = TITLE_H
    titleItem.flexShrink = 0
    this.titleContent = addContentToElement(this.regionsTitle, {
      text: "Regions",
      textSize: 30,
      sizeOverride: new vec2(CONTENT_W, TITLE_H)
    })
    this.titleContent.useTextColorOverride = true
    this.titleContent.textColorOverride = ACCENT_COLOR

    const rows = [this.regionsRow1, this.regionsRow2, this.regionsRow3, this.regionsRowActions]
    for (const row of rows) this.buildRow(row)

    // Region buttons: hosts named Btn_<regionId>, authored under rows 1-3 (3 per row, catalog order).
    const regions = AnatomyCatalogService.getRegions()
    for (const r of regions) {
      const host = this.findChildByName(this.regionsContent, `Btn_${r.id}`)
      if (!host) {
        print(`[SpatialUIPresenter] ERROR: missing host Btn_${r.id}`)
        continue
      }
      const label = this.addButton(host, AnatomyCatalogService.getRegionShortLabel(r.id), () => this.pickRegion(r.id))
      this.regionLabels.set(r.id, label)
    }
    this.isolateLabel = this.addButton(this.btnIsolate, "Isolate", () => this.toggleIsolate())
    this.addButton(this.btnFullBody, "Show All", () => this.showAll())
    this.addButton(this.btnRegionsDone, "Done", () => this.closeRegions())

    for (const row of rows) (row.getComponent(FlexLayout.getTypeName()) as FlexLayout).refreshChildren()
    column.refreshChildren()
    print(`[SpatialUIPresenter] built Regions panel with ${this.regionLabels.size} regions`)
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
    const content = addContentToElement(host, {text: label, textSize: 32})
    content.useTextColorOverride = true
    content.textColorOverride = TEXT_COLOR
    button.onTriggerUp.add(() => {
      if (!UIPressGuard.accept()) {
        print(`[SpatialUIPresenter] ${host.name} ignored (press cooldown)`)
        return
      }
      print(`[SpatialUIPresenter] ${host.name} pressed`)
      onPress()
    })
    return content
  }

  private openRegions(): void {
    if (!this.stateMachine?.isPlaced()) return
    this.closeParts(false)
    const pose = this.dock.getWorldPose()
    const t = this.regionsPanel.getTransform()
    t.setWorldPosition(pose.position)
    t.setWorldRotation(pose.rotation)
    t.setWorldScale(vec3.one())
    this.regionsOpen = true
    this.dock.setReplacedByPanel(true)
    this.applyRegionsPanel(this.stateMachine.getContext())
  }

  // ---- PartsPanel (Bones) --------------------------------------------------------

  private openParts(): void {
    const sm = this.stateMachine
    if (!sm?.isPlaced() || !this.partsPanel) return
    if (this.regionsOpen) {
      this.regionsOpen = false
      this.applyRegionsPanel(sm.getContext())
    }
    const pose = this.dock.getWorldPose()
    const t = this.partsPanel.panelRoot.getTransform()
    t.setWorldPosition(pose.position)
    t.setWorldRotation(pose.rotation)
    t.setWorldScale(vec3.one())
    this.partsOpen = true
    this.dock.setReplacedByPanel(true)
    this.partsPanel.show(sm.getContext())
  }

  /** Hides the PartsPanel; gives the dock back unless another panel takes its place. */
  private closeParts(restoreDock: boolean = true): void {
    if (!this.partsOpen) return
    this.partsOpen = false
    this.partsPanel?.hide()
    if (restoreDock) this.dock.setReplacedByPanel(false)
  }

  private closeRegions(): void {
    this.regionsOpen = false
    this.applyRegionsPanel(this.stateMachine?.getContext() ?? null)
    this.dock.setReplacedByPanel(false)
  }

  private pickRegion(regionId: string): void {
    const sm = this.stateMachine
    if (!sm) return
    sm.setRegionFilter(regionId, sm.getContext().filterStyle)
  }

  private toggleIsolate(): void {
    const sm = this.stateMachine
    if (!sm) return
    const ctx = sm.getContext()
    if (!ctx.regionId) {
      if (this.titleContent) this.titleContent.text = "Pick a region first"
      return
    }
    if (ctx.filterStyle === "isolate") {
      sm.setRegionFilter(ctx.regionId, "dim")
      return
    }
    sm.setRegionFilter(ctx.regionId, "isolate")
    this.closeRegions()
  }

  private showAll(): void {
    this.stateMachine?.setRegionFilter(null, "dim")
    this.closeRegions()
  }

  private applyRegionsPanel(ctx: Readonly<ExperienceContext> | null): void {
    const show = this.regionsOpen && !!ctx && ctx.placed
    if (this.regionsPanel.enabled !== show) this.regionsPanel.enabled = show
    if (!ctx) return
    for (const [id, label] of this.regionLabels) {
      label.textColorOverride = id === ctx.regionId ? ACCENT_COLOR : TEXT_COLOR
    }
    if (this.isolateLabel) {
      this.isolateLabel.textColorOverride = ctx.filterStyle === "isolate" && ctx.regionId ? ACCENT_COLOR : TEXT_COLOR
    }
    if (this.titleContent) {
      if (!ctx.regionId) this.titleContent.text = "Regions · pick one to filter"
      else {
        const name = AnatomyCatalogService.getRegion(ctx.regionId)?.name.en ?? ctx.regionId
        this.titleContent.text = `${name} · ${ctx.filterStyle === "isolate" ? "isolated" : "others dimmed"}`
      }
    }
  }

  // ---- State ----------------------------------------------------------------------

  private es = false
  private route: string[] = []
  private cursor = 0
  private quiz = -1
  private readonly answers = [0, 1, 2, 2]
  private firstTry = 0
  private missed = false
  private correctLast = false
  private detail = 0
  private rate = 1
  private span = 1
  private readonly legs = "region_07_thighs_legs"
  private readonly knee = ["grp_leg_femur_L", "grp_leg_patella_L", "grp_leg_tibia_L"]
  private readonly arms = "region_04_shoulder_arms"
  private readonly elbow = ["grp_arm_humerus_L", "grp_arm_radius_L", "grp_arm_ulna_L"]

  private readonly forearm = ["grp_arm_humerus_L", "grp_arm_ulna_L", "grp_arm_radius_L"]
  private rotationLesson = false
  private menu = false
  private completed = new Set<string>()
  private targets: string[] = []
  private errors = new Set<string>()
  private found = 0
  private lastHit = ""
  private lastHitCorrect = false

  private identify(id: string): boolean {
    if (!this.targets.length) return false
    const target = this.targets[this.found]
    if (!target) return true
    this.lastHit = id
    this.lastHitCorrect = id === target
    if (this.lastHitCorrect) this.found++
    else this.errors.add(target)
    this.renderStudy()
    return true
  }

  private startPractice(ids: string[]): void {
    this.stateMachine?.setRegionFilter(null, "dim")
    this.targets = ids
    this.errors.clear()
    this.found = 0
    this.lastHit = ""
    this.lastHitCorrect = false
    this.menu = false
    this.renderStudy()
  }

  private renderStudy(): void {
    const ctx = this.stateMachine?.getContext()
    if (!ctx) return
    const es = this.es
    const knee = ctx.regionId === this.legs
    const guided = this.route.length > 0
    const labels = [
      guided ? (this.cursor + 1 < this.route.length ? (es ? "Sigue" : "Next") : (es ? "Prueba" : "Quiz")) : (es ? "Guía" : "Guide"),
      guided || this.quiz >= 0 ? (es ? "Libre" : "Free") : (es ? "Prueba" : "Quiz"),
      es ? "EN" : "ES",
      [es ? "Aislar" : "Focus", "2x", es ? "Volver" : "Restore"][this.detail],
      (es ? "Vel " : "Rate ") + this.rate + "x",
      (es ? "Arco " : "Arc ") + this.span * 100 + "%"
    ]
    if (this.detail === 1 && ctx.selectedGroupId && !AnatomyCatalogService.isUnitId(ctx.selectedGroupId)) {
      labels[3] = es ? "Volver" : "Restore"
    }
    if (!ctx.selectedGroupId && this.quiz < 0) labels[3] = es ? "Lecciones" : "Lessons"
    if (this.menu || this.targets.length) {
      const exit = es ? "Libre" : "Free"
      const lang = es ? "EN" : "ES"
      if (this.menu) {
        const names = es ? ["Codo", "Rodilla", "Giro"] : ["Elbow", "Knee", "Rotation"]
        this.dock.showStudy([es ? "Busca 3D" : "Find 3D", exit, lang, ...names],
          (es ? "Pruebas completas " : "Quizzes completed ") + this.completed.size + "/3\n" +
          (es ? "Elige una guía o Busca 3D" : "Choose a guide or Find 3D"))
        return
      }
      const total = this.targets.length
      const current = this.targets[this.found]
      const name = (id: string) => AnatomyCatalogService.getUnit(id)?.name[es ? "es" : "en"] ?? ""
      const retry = this.errors.size ? (es ? "Repasar" : "Review") : (es ? "Repetir" : "Repeat")
      const feedback = !this.lastHit ? (es ? "Pellizca en el modelo" : "Pinch on the model") :
        this.lastHitCorrect ? (es ? "Correcto" : "Correct") : (es ? "Elegiste " : "Picked ") + name(this.lastHit)
      const text = current ? (this.found + 1) + "/" + total + " · " + name(current) + "\n" + feedback :
        total + "/" + total + (es ? " · Completado" : " · Complete") + "\n" +
        (es ? "Al primer intento " : "First try ") + (total - this.errors.size) + "/" + total
      this.dock.showStudy([es ? "Menú" : "Menu", exit, lang, es ? "Reiniciar" : "Restart",
        es ? "Codo" : "Elbow", current ? (es ? "Rodilla" : "Knee") : retry], text)
      return
    }
    let prompt = es ? "Apunta y junta pulgar e índice" : "Aim and pinch thumb to index"
    if (ctx.regionId) prompt = AnatomyCatalogService.getRegionShortLabel(ctx.regionId) + (es ? " · Guía para estudiar" : " · Guide to study")
    if (ctx.selectedGroupId) {
      const canZoom = AnatomyCatalogService.isUnitId(ctx.selectedGroupId)
      prompt = canZoom ? (es ? "Aislar > 2x" : "Focus > 2x") : (es ? "Aislar grupo" : "Focus group")
      if (ctx.motion.movementId) prompt += es ? " · Play para mover" : " · Play for motion"
    }
    if (guided && this.route !== this.forearm && this.route !== this.elbow && this.route !== this.knee && this.cursor + 1 === this.route.length) {
      labels[0] = es ? "Codo" : "Elbow"
    }
    if (guided) {
      const hints = this.rotationLesson ? (es ?
        ["Húmero · brazo", "Cúbito · lado del meñique", "Radio · observa el giro"] :
        ["Humerus · upper arm", "Ulna · little finger side", "Radius · watch rotation"]) : knee ? (es ? ["Fémur · muslo", "Rótula · mejora la palanca", "Tibia · observa la rótula"] :
        ["Femur · thigh", "Patella · improves leverage", "Tibia · watch the kneecap"]) : es ? ["Húmero · brazo", "Radio · lado del pulgar", "Cúbito · observa la flexión"] :
        ["Humerus · upper arm", "Radius · thumb side", "Ulna · watch flexion"]
      const unit = AnatomyCatalogService.getUnit(this.route[this.cursor])
      prompt = (this.cursor + 1) + "/" + this.route.length + " · " +
        (this.rotationLesson || this.route === this.elbow || knee ? hints[this.cursor] : unit?.name[es ? "es" : "en"] ?? "")
    }
    if (this.quiz >= 0) {
      labels[0] = this.quiz === this.answers.length ? (es ? "Repetir" : "Retry") : (es ? "Reiniciar" : "Restart")
      const questions = es ? ["¿Hueso del brazo?", "¿Lado del pulgar?", "¿Lado del meñique?", "¿Plano de flexión del codo?", "4/4 · ¡Completado!"] :
        ["Upper arm bone?", "Thumb side of forearm?", "Little finger side?", "Elbow flexion plane?", "4/4 · Complete!"]
      if (knee) {
        questions.splice(0, 4, ...(es ?
          ["¿Hueso del muslo?", "¿Mejora la palanca?", "¿Soporta más peso en la pierna?", "¿Plano de flexión de rodilla?"] :
          ["Thigh bone?", "Improves muscle leverage?", "Main load-bearing shin bone?", "Knee flexion plane?"]))
      }
      if (this.rotationLesson) {
        questions[1] = es ? "¿Qué hueso gira sobre el cúbito?" : "Which bone rotates about the ulna?"
        questions[3] = es ? "¿Qué eje sigue el giro?" : "Forearm rotation axis?"
      }
      const choices = this.quiz === 3 && this.rotationLesson ?
        (es ? ["Ant-post", "Lateral", "Largo"] : ["Front-back", "Side-side", "Long"]) :
        this.quiz === 3 ? (es ? ["Frontal", "Axial", "Sagital"] : ["Frontal", "Axial", "Sagittal"]) :
        knee ? (es ? ["Fémur", "Rótula", "Tibia"] : ["Femur", "Patella", "Tibia"]) :
        (es ? ["Húmero", "Radio", "Cúbito"] : ["Humerus", "Radius", "Ulna"])
      labels.splice(3, 3, ...(this.quiz === this.answers.length ? (es ? ["Guía", "Libre", "Repetir"] : ["Guide", "Free", "Retry"]) : choices))
      const hints = es ? ["Entre hombro y codo", "Gira sobre el cúbito", "Forma la punta del codo", "Separa derecha e izquierda"] :
        ["Between shoulder and elbow", "Rotates around the ulna", "Forms the elbow tip", "Divides left and right"]
      if (knee) {
        hints.splice(0, 3, ...(es ?
          ["De la cadera a la rodilla", "Delante de la rodilla", "Entre rodilla y tobillo"] :
          ["From hip to knee", "In front of the knee", "Between knee and ankle"]))
      }
      if (this.rotationLesson) {
        hints[1] = es ? "Del lado del pulgar" : "Thumb side"
        hints[3] = es ? "Del codo a la muñeca" : "From elbow to wrist"
      }
      if (this.quiz === this.answers.length) {
        prompt = questions[this.quiz] + "\n" + (es ? "Al primer intento " : "First try ") + this.firstTry + "/4"
      } else {
        const progress = (this.quiz + 1) + "/4 · " + questions[this.quiz]
        const help = this.missed ? (es ? "Reintenta · " : "Retry · ") + hints[this.quiz] :
          this.correctLast ? (es ? "Correcto · Sigue abajo" : "Correct · Choose below") :
          (es ? "Pellizca una opción abajo" : "Pinch an answer below")
        prompt = progress + "\n" + help
      }
    }
    this.dock.showStudy(labels, prompt)
  }

  private studyPress(i: number): void {
    const sm = this.stateMachine
    if (!sm || !sm.isPlaced()) return
    const ctx = sm.getContext()
    if ((this.menu || this.targets.length) && i !== 2) {
      const practice = this.targets.length > 0
      if (practice && i === 5 && this.found === this.targets.length) {
        this.startPractice(this.errors.size ? Array.from(this.errors) : this.targets)
        return
      }
      if ((!practice && i === 0) || (practice && i === 3)) {
        this.startPractice([...this.elbow, ...this.knee])
        return
      }
      this.targets = []
      this.menu = practice && i === 0
      if (i >= 3) {
        const choice = practice ? i - 1 : i
        sm.setRegionFilter(choice === 4 ? this.legs : this.arms, "dim")
        this.rotationLesson = choice === 5
        this.studyPress(0)
        return
      }
      this.renderStudy()
      return
    }
    if (i === 3 && !ctx.selectedGroupId && this.quiz < 0) {
      this.menu = true
      this.renderStudy()
      return
    }
    if (this.quiz === this.answers.length && i >= 3) {
      this.quiz = i === 3 ? -1 : this.quiz
      if (i === 3) sm.setRegionFilter(ctx.regionId === this.legs ? this.legs : this.arms, "dim")
      i = i === 4 ? 1 : 0
    }
    const active = this.route.length > 0 || this.quiz >= 0
    if (i === 0 && this.route.length && this.route !== this.forearm && this.route !== this.elbow && this.route !== this.knee && this.cursor + 1 === this.route.length) {
      sm.setRegionFilter(this.arms, "dim")
      this.studyPress(0)
      return
    }
    if (i === 2) {
      this.es = !this.es
      this.applyCard(ctx)
    } else if (i === 1 && active) {
      this.rotationLesson = false
      this.route = []
      this.quiz = -1
      this.detail = 0
      this.selection.setDetail(0)
      sm.clearSelection()
      sm.setRegionFilter(null, "dim")
    } else if (i === 1 || (i === 0 && (this.quiz >= 0 || (active && this.cursor + 1 === this.route.length)))) {
      this.route = []
      this.quiz = 0
      this.firstTry = 0
      this.missed = this.correctLast = false
      sm.clearSelection()
      sm.setMode("side_by_side")
    } else if (this.quiz >= 0) {
      if (this.quiz < this.answers.length) {
        const correct = i - 3 === this.answers[this.quiz]
        if (correct) {
          if (!this.missed) this.firstTry++
          this.quiz++
          if (this.quiz === this.answers.length) {
            this.completed.add(this.rotationLesson ? "rotation" : ctx.regionId === this.legs ? "knee" : "elbow")
          }
        }
        this.correctLast = correct
        this.missed = !correct
      }
    } else if (i === 0) {
      if (!active) {
        const region = ctx.regionId ?? this.arms
        sm.setMode("side_by_side")
        sm.setRegionFilter(region, "dim")
        this.route = this.rotationLesson ? this.forearm : region === this.arms ? this.elbow : region === this.legs ? this.knee : AnatomyCatalogService.getGroupsForRegion(region).map(g => g.groupId)
        this.cursor = 0
      } else this.cursor++
      this.showLessonStep(sm)
      return
    } else if (i === 3) {
      if (ctx.selectedGroupId) {
        this.detail = (this.detail + 1) % (AnatomyCatalogService.isUnitId(ctx.selectedGroupId) ? 3 : 2)
        this.selection.setDetail(this.detail)
      }
    } else {
      if (i === 4) this.rate = this.rate === 1 ? 0.5 : this.rate === 0.5 ? 1.5 : 1
      if (i === 5) this.span = this.span === 1 ? 0.5 : 1
      this.articulation?.setPlayback(this.rate, this.span)
      this.applyCard(ctx)
    }
    this.renderStudy()
  }

  private showLessonStep(sm: ExperienceStateMachine): void {
    this.detail = 0
    this.selection.setDetail(0)
    const target = this.route[this.cursor]
    if (target && sm.getContext().selectedGroupId !== target) sm.selectGroup(target)
    else this.applyCard(sm.getContext())
    if (this.rotationLesson && target === this.forearm[2]) {
      sm.selectMotion("mov_forearm_pronation_L")
      sm.playMotion()
    } else if (!this.rotationLesson && (target === this.elbow[2] || target === this.knee[2])) {
      sm.selectMotion(target === this.knee[2] ? "mov_knee_flexion_L" : "mov_elbow_flexion_L")
      sm.playMotion()
    }
    this.renderStudy()
  }

  private onStateChange(change: StateChange): void {
    const ctx = change.context
    if (!ctx.placed || change.command.type === "SET_REGION" || change.command.type === "SELECT_GROUP") {
      this.menu = false
      this.targets = []
    }
    if (change.command.type === "RESET") this.completed.clear()
    if (!ctx.placed || change.command.type === "SET_REGION" ||
        (change.command.type === "SELECT_GROUP" && ctx.selectedGroupId !== this.route[this.cursor]) ||
        (change.command.type === "CLEAR_SELECTION" && this.route.length)) {
      this.rotationLesson = false
      this.route = []
      this.quiz = -1
    }
    if (!ctx.placed) {
      this.span = this.rate = 1
      this.articulation?.setPlayback(1, 1)
    }
    if (!ctx.selectedGroupId || ctx.selectedGroupId !== change.previousContext.selectedGroupId) {
      if (this.detail) this.selection.setDetail(0)
      this.detail = 0
    }
    this.renderStudy()
    if (!change.context.placed && this.regionsOpen) {
      this.regionsOpen = false
      this.dock.setReplacedByPanel(false)
    }
    if (!change.context.placed) this.closeParts()
    else if (this.partsOpen && change.context.selectedGroupId !== change.previousContext.selectedGroupId) this.partsPanel.refresh()
    this.apply(change.context)
  }

  private apply(ctx: Readonly<ExperienceContext>): void {
    this.applyRegionsPanel(ctx)
    this.applyCard(ctx)
  }

  private applyCard(ctx: Readonly<ExperienceContext>): void {
    const groupId = ctx.placed ? ctx.selectedGroupId : null
    const content = groupId ? AnatomyCatalogService.getCardContent(groupId) : null
    if (!groupId || !content) {
      this.cardGroupId = null
      this.cardSex = null
      this.cardPlacedFrom = null
      this.infoCard.hide()
      this.setLeaderVisible(false)
      return
    }
    const sex = this.pickCardSex(ctx)
    if (!sex) {
      this.infoCard.hide()
      this.setLeaderVisible(false)
      return
    }
    const changed = groupId !== this.cardGroupId || sex !== this.cardSex
    this.cardGroupId = groupId
    this.cardSex = sex
    if (this.es) {
      const unit = AnatomyCatalogService.getUnit(groupId) ?? AnatomyCatalogService.getSet(groupId)
      if (unit) content.description = unit.description.es
    }
    this.infoCard.show(content, this.buildNavView(ctx, groupId), this.buildMotionView(ctx, groupId)) // one card only
    if (changed || !this.cardPlacedFrom) this.placeCard()
    print(`[SpatialUIPresenter] card "${content.title}" / "${content.subtitle}" on ${sex}`)
  }

  /** The skeleton the user picked, if still shown; otherwise the active one (female in Side-by-Side). */
  private pickCardSex(ctx: Readonly<ExperienceContext>): SexKey | null {
    const picked = this.selection.getLastPickedSex()
    const active = (s: SexKey) => this.selection.getSkeletonRoot(s).isEnabledInHierarchy
    if (picked && active(picked)) return picked
    if (ctx.mode === "male") return active("male") ? "male" : null
    if (ctx.mode === "female") return active("female") ? "female" : null
    if (active("female")) return "female"
    return active("male") ? "male" : null
  }

  // ---- Card navigation & movement (§8.3, §8.11) ------------------------------------

  private buildNavView(ctx: Readonly<ExperienceContext>, id: string): CardNavView {
    const unit = AnatomyCatalogService.getUnit(id)
    if (!unit) return {prev: null, next: null, position: "", canSelectSet: false, canResetPose: ctx.posed}
    if (this.route.length && this.route[this.cursor] === id) {
      const count = this.route.length
      return {
        prev: this.route[(this.cursor + count - 1) % count],
        next: this.route[(this.cursor + 1) % count],
        position: (this.cursor + 1) + " / " + count,
        canSelectSet: !!unit.setId,
        canResetPose: ctx.posed
      }
    }
    const n = AnatomyCatalogService.neighbors(id)
    return {
      prev: n.prev,
      next: n.next,
      position: n.count > 1 ? `${n.index + 1} / ${n.count}` : "",
      canSelectSet: !!unit.setId,
      canResetPose: ctx.posed
    }
  }

  private buildMotionView(ctx: Readonly<ExperienceContext>, id: string): CardMotionView | null {
    const unit = AnatomyCatalogService.getUnit(id)
    if (unit && unit.motionRole === "fixed") {
      const note = unit.fixedNote ? unit.fixedNote.en : "Fixed here: this joint moves very little."
      return {fixedNote: note, label: null, sub: null, buttons: [], playing: false}
    }
    const ids = AnatomyCatalogService.getMovementIdsFor(id)
    if (ids.length === 0) return null
    const active = ctx.motion.movementId && ids.indexOf(ctx.motion.movementId) >= 0 ? ctx.motion.movementId : ids[0]
    const m = AnatomyCatalogService.getMovement(active)
    if (!m) return null
    let buttons: {label: string; active: boolean}[]
    if (ids.length <= 3) {
      buttons = ids.map((mid) => ({label: this.shortMovementName(mid), active: mid === active}))
    } else {
      // Sets with many movements (a whole hand: 9): cycle with < and >.
      const i = ids.indexOf(active)
      buttons = [
        {label: "<", active: false},
        {label: `${this.shortMovementName(active)} ${i + 1}/${ids.length}`, active: true},
        {label: ">", active: false}
      ]
    }
    const joint = m.jointId ? AnatomyCatalogService.getJoint(m.jointId) : null
    const sub = active.startsWith("mov_forearm_pronation_")
      ? (this.es ? "Eje longitudinal · radio y cúbito" : "Long axis · radius and ulna")
      : active.startsWith("mov_knee_flexion_")
      ? (this.es ? "Eje ML · sagital · tibia + rótula" : "ML axis · sagittal · tibia + patella")
      : active.startsWith("mov_elbow_flexion_")
      ? (this.es ? "Eje ML · sagital · radio + cúbito" : "ML axis · sagittal · radius + ulna")
      : m.limitNote ? m.limitNote[this.es ? "es" : "en"] : this.motionAxis(m)
    return {fixedNote: null, label: this.motionReadout(m), sub, buttons, playing: ctx.motion.playback === "playing"}
  }

  private motionAxis(m: MovementRecord): string {
    const axis = m.drives.length === 1 ? m.drives[0].axis : null
    if (!axis || m.type !== "rotation") return m.name.es
    const planes = this.es ? ["X · sagital", "Y · transversal", "Z · frontal"] :
      ["X · sagittal", "Y · transverse", "Z · frontal"]
    const i = axis.findIndex(v => Math.abs(v) >= 0.95)
    return i < 0 ? m.name.es : (this.es ? "Eje local " : "Local axis ") + planes[i]
  }

  /** "Hip · Flexion 60°   -30 to 120°" from the live (effective) value. */
  private motionReadout(m: MovementRecord): string {
    const joint = m.jointId ? AnatomyCatalogService.getJoint(m.jointId) : null
    const v = this.articulation ? this.articulation.getEffectiveValue(m.movementId) : 0
    if (m.movementId.startsWith("mov_forearm_pronation_")) {
      const a = Math.round(v + m.anatomicalAtRest)
      const label = a === 0 ? "Neutral" : a > 0 ? (this.es ? "Pronación" : "Pronation") : (this.es ? "Supinación" : "Supination")
      return label + " " + Math.abs(a) + "° · " + m.defaultSpeed * this.rate + "°/s"
    }
    const knee = m.movementId.startsWith("mov_knee_flexion_")
    if (knee || m.movementId.startsWith("mov_elbow_flexion_")) {
      const angle = Math.round(v + m.anatomicalAtRest)
      const lo = m.min * this.span + m.anatomicalAtRest
      const hi = m.max * this.span + m.anatomicalAtRest
      return `${knee ? (this.es ? "Rodilla" : "Knee") : (this.es ? "Codo" : "Elbow")} ${angle}° · ${lo}–${hi}° · ${m.defaultSpeed * this.rate}°/s`
    }
    return `${joint ? `${joint.name.en} · ` : ""}${formatMotionValue(m, v)}   ${formatMotionRange(m)}`
  }

  private shortMovementName(movementId: string): string {
    const m = AnatomyCatalogService.getMovement(movementId)
    if (!m) return movementId
    const joint = m.jointId ? AnatomyCatalogService.getJoint(m.jointId) : null
    const base = MOVEMENT_SHORT[m.name.en] ?? m.name.en
    // A set can offer the same movement on several joints (fingers): prefix the joint then.
    if (joint && joint.jointId.indexOf("finger") >= 0) return joint.name.en.replace(" Finger", "")
    if (joint && (joint.jointId.indexOf("thumb") >= 0 || joint.jointId.indexOf("toes") >= 0)) return `${joint.name.en} ${base}`.slice(0, 14)
    return base
  }

  private onCardAction(a: CardAction): void {
    const sm = this.stateMachine
    if (!sm) return
    const ctx = sm.getContext()
    const id = ctx.selectedGroupId
    switch (a.type) {
      case "close":
        sm.clearSelection()
        return
      case "prev":
      case "next": {
        if (!id) return
        if (this.route.length) {
          const count = this.route.length
          this.cursor = (this.cursor + count + (a.type === "prev" ? -1 : 1)) % count
          this.showLessonStep(sm)
          return
        }
        const n = AnatomyCatalogService.neighbors(id)
        const target = a.type === "prev" ? n.prev : n.next
        if (target) sm.selectGroup(target)
        return
      }
      case "select_set": {
        const set = id ? AnatomyCatalogService.getSetOf(id) : null
        if (set) sm.selectGroup(set.setId)
        return
      }
      case "motion": {
        if (!id) return
        const ids = AnatomyCatalogService.getMovementIdsFor(id)
        if (ids.length === 0) return
        if (ids.length <= 3) {
          if (ids[a.index]) sm.selectMotion(ids[a.index])
          return
        }
        if (a.index === 1) return
        const cur = Math.max(0, ids.indexOf(ctx.motion.movementId ?? ids[0]))
        const next = (cur + (a.index === 0 ? -1 : 1) + ids.length) % ids.length
        sm.selectMotion(ids[next])
        return
      }
      case "play_pause":
        if (ctx.motion.playback === "playing") sm.pauseMotion()
        else sm.playMotion()
        return
      case "step":
        sm.stepMotion(a.direction)
        return
      case "reset_pose":
        sm.resetPose()
        return
    }
  }

  // ---- Card placement -------------------------------------------------------------

  private dockAtPlacement: vec3 | null = null
  private cardHeight = 0

  // Projected rectangle centres and combined half extents, in cm at card depth.
  private preferredSide(side: number, lateral: number, forward: number): number {
    // A comfort threshold, independent of device-specific display bounds.
    return forward > 0 && side * lateral < -0.2 ? -side : side
  }

  private cardOffset(side: number, gap: number, x: number, y: number, w: number, h: number): number {
    const preferred = side * gap
    if (Math.abs(y) >= h || Math.abs(x - preferred) >= w) return preferred
    if (Math.abs(x + preferred) >= w) return -preferred
    // Both sides blocked. Clear the nearer edge while preserving bone clearance.
    return x > 0 ? Math.min(-gap, x - w) : Math.max(gap, x + w)
  }

  private onUpdate(): void {
    if (!this.cardGroupId || !this.cardSex || !this.infoCard || !this.infoCard.isVisible()) return
    this.updateMotionReadout()
    const camPos = this.camera.getTransform().getWorldPosition()
    const dockMoved = this.dockAtPlacement && this.dockAtPlacement.distance(this.dock.getWorldPose().position) > 1
    if (dockMoved || this.cardHeight !== this.infoCard.getHeight() ||
        (this.cardPlacedFrom && camPos.distance(this.cardPlacedFrom) > REPLACE_CARD_MOVE_CM)) {
      this.placeCard()
    } else {
      this.faceCamera()
    }
  }

  /**
   * Places the card between the user and the bone, at a comfortable reading distance, offset to the
   * outer side of the bone so it never covers it; scaled so it subtends the same angle as at 110 cm.
   */
  private cardSide = 1

  private placeCard(): void {
    if (!this.cardGroupId || !this.cardSex) return
    const anchor = this.selection.getAnchorWorld(this.cardGroupId, this.cardSex)
    if (!anchor) return
    const camPos = this.camera.getTransform().getWorldPosition()
    const toAnchor = anchor.sub(camPos)
    const dist = Math.max(1, toAnchor.length)
    const dir = toAnchor.uniformScale(1 / dist)
    let right = dir.cross(vec3.up())
    right = right.length > 1e-4 ? right.normalize() : vec3.right()

    const cardDist = Math.min(CARD_MAX_DIST, Math.max(CARD_MIN_DIST, dist - CARD_IN_FRONT_OF_BONE))
    const scale = Math.min(1.1, Math.max(0.5, cardDist / CARD_DESIGN_DIST))
    // Prefer the inward side when the outward card centre would be far off axis.
    const look = this.camera.getTransform().getWorldRotation().multiplyVec3(new vec3(0, 0, -1))
    const sign = this.preferredSide(this.outwardSign(), right.dot(look), dir.dot(look))
    const boneHalfAtCard = (BONE_HALF_WIDTH * Math.min(cardDist, dist)) / dist
    const offset = (CARD_W / 2) * scale + CARD_SIDE_MARGIN + boneHalfAtCard
    const depth = Math.min(cardDist, dist)
    this.dockAtPlacement = this.dock.getWorldPose().position
    this.cardHeight = this.infoCard.getHeight()
    const dock = this.dockAtPlacement.sub(camPos)
    const z = dir.dot(dock)
    let shift = sign * offset
    if (z > 1) {
      const ratio = depth / z
      const x = right.dot(dock) * ratio
      const y = right.cross(dir).dot(dock) * ratio
      // Reserve the largest dock footprint, including Reset Pose and replacement panels.
      const w = PANEL_W / 2 * ratio + CARD_W * scale / 2 + CARD_SIDE_MARGIN
      const h = 20 * ratio + this.cardHeight * scale / 2 + CARD_SIDE_MARGIN
      shift = this.cardOffset(sign, offset, x, y, w, h)
    }
    this.cardSide = shift < 0 ? -1 : 1
    const pos = camPos.add(dir.uniformScale(depth)).add(right.uniformScale(shift))

    const t = this.infoCard.cardRoot.getTransform()
    t.setWorldPosition(pos)
    t.setWorldScale(new vec3(scale, scale, scale))
    this.cardPlacedFrom = camPos
    this.faceCamera()
  }

  /** +1 = user's right. Side-by-Side: outside of each skeleton; single view: the bone's own side. */
  private outwardSign(): number {
    const ctx = this.stateMachine?.getContext()
    if (ctx?.mode === "side_by_side") return this.cardSex === "female" ? 1 : -1
    const a = this.cardGroupId && this.cardSex ? AnatomyCatalogService.getAnchorCm(this.cardGroupId, this.cardSex) : null
    // Skeleton faces the user (+Z), so its local +X is on the user's right.
    return a && a[0] < -1 ? -1 : 1
  }

  /** Live angle on the card: text only, no relayout. */
  private updateMotionReadout(): void {
    const view = this.infoCard.getMotionView()
    if (!view || view.fixedNote || view.label === null) return
    const id = this.stateMachine?.getContext().motion.movementId
    const m = id ? AnatomyCatalogService.getMovement(id) : null
    if (m) this.infoCard.setMotionReadout(this.motionReadout(m))
  }

  private faceCamera(): void {
    const camPos = this.camera.getTransform().getWorldPosition()
    const t = this.infoCard.cardRoot.getTransform()
    const pos = t.getWorldPosition()
    const d = camPos.sub(pos)
    const yaw = Math.atan2(d.x, d.z)
    const pitch = Math.atan2(d.y, Math.hypot(d.x, d.z))
    t.setWorldRotation(quat.angleAxis(yaw, vec3.up()).multiply(quat.angleAxis(-pitch, vec3.right())))
    this.updateLeader()
  }

  // ---- Leader line ----------------------------------------------------------------

  private buildLeader(): void {
    if (this.leaderVisual) return
    // Unit box along +Z in [0, 1], scaled per frame to the card -> anchor segment.
    const builder = new MeshBuilder([
      {name: "position", components: 3},
      {name: "normal", components: 3},
      {name: "texture0", components: 2}
    ])
    builder.topology = MeshTopology.Triangles
    builder.indexType = MeshIndexType.UInt16
    const h = 0.5
    const corners = [
      new vec3(-h, -h, 0),
      new vec3(h, -h, 0),
      new vec3(h, h, 0),
      new vec3(-h, h, 0),
      new vec3(-h, -h, 1),
      new vec3(h, -h, 1),
      new vec3(h, h, 1),
      new vec3(-h, h, 1)
    ]
    const verts: number[] = []
    for (const c of corners) verts.push(c.x, c.y, c.z, 0, 1, 0, 0, 0)
    const faces = [
      [0, 1, 2, 3],
      [4, 5, 6, 7],
      [0, 1, 5, 4],
      [1, 2, 6, 5],
      [2, 3, 7, 6],
      [3, 0, 4, 7]
    ]
    const idx: number[] = []
    for (const [a, b, c, d] of faces) {
      // Both windings: visible regardless of culling.
      idx.push(a, b, c, a, c, d, a, c, b, a, d, c)
    }
    builder.appendVerticesInterleaved(verts)
    builder.appendIndices(idx)
    builder.updateMesh()
    const visual = this.leaderLine.createComponent("Component.RenderMeshVisual")
    visual.mesh = builder.getMesh()
    visual.mainMaterial = this.leaderMaterial
    this.leaderVisual = visual
    this.setLeaderVisible(false)
  }

  private updateLeader(): void {
    if (!this.cardGroupId || !this.cardSex) return
    const anchor = this.selection.getAnchorWorld(this.cardGroupId, this.cardSex)
    if (!anchor) return
    const cardT = this.infoCard.cardRoot.getTransform()
    const s = cardT.getWorldScale().x
    // Start at the card's inner edge (the side facing the bone), at mid height.
    const inward = this.cardSide > 0 ? -1 : 1
    const start = cardT.getWorldTransform().multiplyPoint(new vec3((inward * CARD_W) / 2, 0, 0))
    const seg = anchor.sub(start)
    const len = seg.length
    if (len < 1) {
      this.setLeaderVisible(false)
      return
    }
    const t = this.leaderLine.getTransform()
    t.setWorldPosition(start)
    t.setWorldRotation(quat.lookAt(seg.uniformScale(1 / len), vec3.up()))
    t.setWorldScale(new vec3(LEADER_THICKNESS * Math.max(1, s), LEADER_THICKNESS * Math.max(1, s), len))
    this.setLeaderVisible(true)
  }

  private setLeaderVisible(visible: boolean): void {
    if (this.leaderLine && this.leaderLine.enabled !== visible) this.leaderLine.enabled = visible
  }

  // ---- Helpers --------------------------------------------------------------------

  private missingInputs(): string[] {
    const required: Array<[string, unknown]> = [
      ["camera", this.camera],
      ["dock", this.dock],
      ["selection", this.selection],
      ["infoCard", this.infoCard],
      ["partsPanel", this.partsPanel],
      ["leaderLine", this.leaderLine],
      ["leaderMaterial", this.leaderMaterial],
      ["regionsPanel", this.regionsPanel],
      ["regionsBacking", this.regionsBacking],
      ["regionsContent", this.regionsContent],
      ["regionsTitle", this.regionsTitle],
      ["regionsRow1", this.regionsRow1],
      ["regionsRow2", this.regionsRow2],
      ["regionsRow3", this.regionsRow3],
      ["regionsRowActions", this.regionsRowActions],
      ["btnIsolate", this.btnIsolate],
      ["btnFullBody", this.btnFullBody],
      ["btnRegionsDone", this.btnRegionsDone]
    ]
    return required.filter(([, v]) => !v).map(([k]) => k)
  }

  private findChildByName(root: SceneObject, name: string): SceneObject | null {
    for (let i = 0; i < root.getChildrenCount(); i++) {
      const c = root.getChild(i)
      if (c.name === name) return c
      const deep = this.findChildByName(c, name)
      if (deep) return deep
    }
    return null
  }

  private setLocalZ(obj: SceneObject, z: number): void {
    const t = obj.getTransform()
    const p = t.getLocalPosition()
    t.setLocalPosition(new vec3(p.x, p.y, z))
  }
}
