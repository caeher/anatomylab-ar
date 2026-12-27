import {Button} from "UIKit.lspkg/Scripts/Components/Button/Button"
import {ElementContent, TextAlignment} from "UIKit.lspkg/Scripts/Components/Content/ElementContent"
import {addContentToElement} from "UIKit.lspkg/Scripts/Components/Content/ElementContentFactory"
import {FlexItem} from "UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexItem"
import {FlexLayout} from "UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexLayout"
import {FlexAlign, FlexDirection, FlexJustify} from "UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexTypes"
import {CanvasController} from "UIKit.lspkg/Scripts/Utility/CanvasController"
import {RoundedRectangle} from "UIKit.lspkg/Scripts/Visuals/RoundedRectangle/RoundedRectangle"
import {CardContent} from "../Data/AnatomyCatalogService"
import {UIPressGuard} from "./UIPressGuard"

// Additive-display palette (design brief "Visual style"): light text on dark translucent blue-gray.
const TEXT_COLOR = new vec4(0xf2 / 255, 0xf5 / 255, 0xf7 / 255, 1) // #F2F5F7
const SECONDARY_COLOR = new vec4(0xc8 / 255, 0xd4 / 255, 0xdb / 255, 1)
const ACCENT_COLOR = new vec4(0x8c / 255, 0xf2 / 255, 0xff / 255, 1) // #8CF2FF
const BACKING_COLOR = new vec4(0x27 / 255, 0x34 / 255, 0x3d / 255, 0.9) // #27343D

// Geometry in cm, designed for a 110 cm reading distance (the presenter scales it with distance).
export const CARD_W = 30
const PAD = 1.6
const CONTENT_W = CARD_W - 2 * PAD
const GAP = 0.6
const BTN_GAP = 0.8
const TITLE_H = 3.4
const SUBTITLE_H = 2.6
const BADGE_H = 2.0
const DESC_H = 3.8
const NOTE_H = 3.8
const MOTION_LABEL_H = 3.0
const MOTION_SUB_H = 2.4
/** Buttons >= 4.4 cm tall (§8.11). Three per row. */
const BTN_H = 4.4
const BTN_W = (CONTENT_W - 2 * BTN_GAP) / 3
const CONTENT_Z = 0.3

/** What the card's movement strip shows (§8.11). Built by the presenter from catalog + pose. */
export interface CardMotionView {
  /** "Fixed here: ..." for the 8 fixed units: replaces the strip, no motion buttons. */
  fixedNote: string | null
  /** Active movement readout, e.g. "Hip · Flexion 60°   -30 to 120°". Null = no movement strip. */
  label: string | null
  /** Spanish joint / movement line, e.g. "Cadera · Flexión". */
  sub: string | null
  /** Movement selector buttons (0 to 3; hidden when the selection offers a single movement). */
  buttons: {label: string; active: boolean}[]
  playing: boolean
}

export interface CardNavView {
  /** Previous / next unit in the set (or the region's set-less units); null hides the arrows. */
  prev: string | null
  next: string | null
  /** e.g. "3 / 27". */
  position: string
  /** `Whole group` (Btn_SelectSet) when the unit belongs to a set. */
  canSelectSet: boolean
  /** Reset Pose on the card (Btn_CardResetPose). */
  canResetPose: boolean
}

export type CardAction =
  | {type: "close"}
  | {type: "prev"}
  | {type: "next"}
  | {type: "select_set"}
  | {type: "motion"; index: number}
  | {type: "play_pause"}
  | {type: "step"; direction: 1 | -1}
  | {type: "reset_pose"}

interface CardButton {
  host: SceneObject
  label: ElementContent
}

/**
 * The single bilingual info card (design brief "Visual style", architecture §3.4, §8.11).
 * Shows: EN title, ES subtitle, region badge, one EN description line, an optional sex-difference
 * note, neighbour navigation (`< Prev` / `Next >`, §8.3 path 3), and — when the unit moves — the
 * movement strip: joint + live angle + range, movement selector, `-` / `Play|Pause` / `+`, plus
 * `Reset Pose`, `Whole group` and `Close`. Fixed units show their `fixedNote` instead.
 *
 * Hosts are authored in Scene.scene under InfoCard_Content (Card_* rows, Btn_* buttons); this script
 * attaches UIKit components at runtime. It has no experience logic: the presenter decides content
 * and placement; button presses are reported through `onAction`.
 */
@component
export class InfoCard extends BaseScriptComponent {
  @input cardRoot: SceneObject
  @input backing: SceneObject
  @input content: SceneObject
  @input titleRow: SceneObject
  @input subtitleRow: SceneObject
  @input badgeRow: SceneObject
  @input descriptionRow: SceneObject
  @input noteRow: SceneObject
  @input btnClose: SceneObject

  private built = false
  private backingRect: RoundedRectangle | null = null
  private column: FlexLayout | null = null
  private title: ElementContent | null = null
  private subtitle: ElementContent | null = null
  private badge: ElementContent | null = null
  private description: ElementContent | null = null
  private note: ElementContent | null = null
  private motionLabel: ElementContent | null = null
  private motionSub: ElementContent | null = null
  private navLabel: ElementContent | null = null
  private rows: {[name: string]: SceneObject} = {}
  private buttons: {[name: string]: CardButton} = {}
  private actionHandlers: Array<(a: CardAction) => void> = []
  private current: CardContent | null = null
  private motion: CardMotionView | null = null
  private nav: CardNavView | null = null
  private height = 0

  /** Builds the UIKit components once. Called by the presenter from OnStart. */
  build(): boolean {
    if (this.built) return true
    const required: Array<[string, SceneObject]> = [
      ["cardRoot", this.cardRoot],
      ["backing", this.backing],
      ["content", this.content],
      ["titleRow", this.titleRow],
      ["subtitleRow", this.subtitleRow],
      ["badgeRow", this.badgeRow],
      ["descriptionRow", this.descriptionRow],
      ["noteRow", this.noteRow],
      ["btnClose", this.btnClose]
    ]
    const missing = required.filter(([, v]) => !v).map(([k]) => k)
    const rowNames = ["Card_NavRow", "Card_MotionLabel", "Card_MotionSub", "Card_MotionSelectRow", "Card_MotionControlRow", "Card_ActionRow"]
    const buttonNames = [
      "Btn_PrevUnit",
      "Btn_NextUnit",
      "Btn_Motion_0",
      "Btn_Motion_1",
      "Btn_Motion_2",
      "Btn_MotionStepBack",
      "Btn_MotionPlayPause",
      "Btn_MotionStepForward",
      "Btn_CardResetPose",
      "Btn_SelectSet"
    ]
    const hosts = new Map<string, SceneObject>()
    for (const n of [...rowNames, ...buttonNames, "Card_NavLabel"]) {
      const o = this.content ? this.findChild(this.content, n) : null
      if (o) hosts.set(n, o)
      else missing.push(n)
    }
    if (missing.length > 0) {
      print(`[InfoCard] ERROR: missing inputs/hosts: ${missing.join(", ")}`)
      return false
    }
    const fullH = this.computeHeight(true, true) // all rows (computed before `built`)
    this.built = true

    new CanvasController(this.cardRoot).ensure(new vec2(CARD_W, fullH))

    // Layer 0: dark translucent backing.
    this.backingRect = this.backing.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle
    this.backingRect.size = new vec2(CARD_W, fullH)
    this.backingRect.cornerRadius = 1.6
    this.backingRect.backgroundColor = BACKING_COLOR
    this.setLocalZ(this.backing, 0)

    // Layer 1: text column, lifted once toward the viewer.
    this.setLocalZ(this.content, CONTENT_Z)
    this.column = this.content.createComponent(FlexLayout.getTypeName()) as FlexLayout
    this.column.direction = FlexDirection.Column
    this.column.width = CONTENT_W
    this.column.height = fullH - 2 * PAD
    this.column.justifyContent = FlexJustify.Start
    this.column.alignItems = FlexAlign.Start
    this.column.rowGap = GAP

    this.title = this.addText(this.titleRow, TITLE_H, 64, TEXT_COLOR)
    this.subtitle = this.addText(this.subtitleRow, SUBTITLE_H, 48, SECONDARY_COLOR)
    this.badge = this.addText(this.badgeRow, BADGE_H, 36, ACCENT_COLOR)
    this.description = this.addText(this.descriptionRow, DESC_H, 44, TEXT_COLOR)
    this.note = this.addText(this.noteRow, NOTE_H, 40, ACCENT_COLOR)

    for (const n of rowNames) this.rows[n] = hosts.get(n) as SceneObject
    this.motionLabel = this.addText(this.rows["Card_MotionLabel"], MOTION_LABEL_H, 40, ACCENT_COLOR)
    this.motionSub = this.addText(this.rows["Card_MotionSub"], MOTION_SUB_H, 34, SECONDARY_COLOR)
    for (const n of ["Card_NavRow", "Card_MotionSelectRow", "Card_MotionControlRow", "Card_ActionRow"]) this.buildRow(this.rows[n])

    // The authored Btn_CardClose moves into the action row (Reset Pose · Whole group · Close).
    if (!this.btnClose.getParent()?.isSame(this.rows["Card_ActionRow"])) this.btnClose.setParent(this.rows["Card_ActionRow"])

    const navLabelHost = hosts.get("Card_NavLabel") as SceneObject
    const navItem = navLabelHost.createComponent(FlexItem.getTypeName()) as FlexItem
    navItem.overrideWidth = BTN_W
    navItem.overrideHeight = BTN_H
    navItem.flexShrink = 0
    this.navLabel = addContentToElement(navLabelHost, {text: " ", textSize: 32, sizeOverride: new vec2(BTN_W, BTN_H)})
    this.navLabel.useTextColorOverride = true
    this.navLabel.textColorOverride = SECONDARY_COLOR

    const btn = (name: string, label: string, action: CardAction, size = 32) => {
      this.buttons[name] = this.addButton(hosts.get(name) as SceneObject, label, size, action)
    }
    btn("Btn_PrevUnit", "< Prev", {type: "prev"})
    btn("Btn_NextUnit", "Next >", {type: "next"})
    btn("Btn_Motion_0", " ", {type: "motion", index: 0}, 28)
    btn("Btn_Motion_1", " ", {type: "motion", index: 1}, 28)
    btn("Btn_Motion_2", " ", {type: "motion", index: 2}, 28)
    btn("Btn_MotionStepBack", "-", {type: "step", direction: -1}, 48)
    btn("Btn_MotionPlayPause", "Play", {type: "play_pause"}, 34)
    btn("Btn_MotionStepForward", "+", {type: "step", direction: 1}, 48)
    btn("Btn_CardResetPose", "Reset Pose", {type: "reset_pose"}, 28)
    btn("Btn_SelectSet", "Whole group", {type: "select_set"}, 28)
    this.buttons["Btn_CardClose"] = this.addButton(this.btnClose, "Close", 32, {type: "close"})

    this.refreshLayout()
    return true
  }

  /** Subscribe to every card button press. */
  onAction(handler: (a: CardAction) => void): void {
    this.actionHandlers.push(handler)
  }

  /** Back-compat: Close only. */
  onClose(handler: () => void): void {
    this.onAction((a) => {
      if (a.type === "close") handler()
    })
  }

  /** Replaces the content (never stacks a second card) and shows the card. */
  show(content: CardContent, nav: CardNavView | null = null, motion: CardMotionView | null = null): void {
    if (!this.build()) return
    this.current = content
    this.nav = nav
    this.motion = motion
    this.title!.text = content.title
    this.subtitle!.text = content.subtitle
    this.badge!.text = content.regionBadge
    this.description!.text = content.description
    const hasNote = !!content.dimorphismNote
    this.note!.text = content.dimorphismNote ?? ""
    this.setEnabled(this.noteRow, hasNote)

    // Neighbour navigation (§8.3 path 3).
    const hasNav = !!nav && (nav.prev !== null || nav.next !== null)
    this.setEnabled(this.rows["Card_NavRow"], hasNav)
    if (hasNav && nav) this.navLabel!.text = nav.position

    // Movement strip, or the fixed note in its place (§8.11).
    const fixed = motion?.fixedNote ?? null
    const hasMotion = !!motion && !fixed && motion.label !== null
    this.setEnabled(this.rows["Card_MotionLabel"], hasMotion || !!fixed)
    this.setEnabled(this.rows["Card_MotionSub"], hasMotion && !!motion?.sub)
    if (fixed) {
      this.motionLabel!.text = fixed
      this.motionLabel!.textColorOverride = SECONDARY_COLOR
    } else if (hasMotion && motion) {
      this.motionLabel!.text = motion.label as string
      this.motionLabel!.textColorOverride = ACCENT_COLOR
      this.motionSub!.text = motion.sub ?? ""
    }
    const options = hasMotion && motion ? motion.buttons : []
    this.setEnabled(this.rows["Card_MotionSelectRow"], options.length > 1)
    for (let i = 0; i < 3; i++) {
      const b = this.buttons[`Btn_Motion_${i}`]
      const o = options[i]
      this.setEnabled(b.host, !!o)
      if (o) {
        b.label.text = o.label
        b.label.textColorOverride = o.active ? ACCENT_COLOR : TEXT_COLOR
      }
    }
    this.setEnabled(this.rows["Card_MotionControlRow"], hasMotion)
    if (hasMotion && motion) this.buttons["Btn_MotionPlayPause"].label.text = motion.playing ? "Pause" : "Play"

    this.setEnabled(this.buttons["Btn_CardResetPose"].host, !!nav && nav.canResetPose)
    this.setEnabled(this.buttons["Btn_SelectSet"].host, !!nav && nav.canSelectSet)

    this.height = this.computeHeight(hasNote, hasNav)
    this.backingRect!.size = new vec2(CARD_W, this.height)
    this.column!.height = this.height - 2 * PAD
    if (!this.cardRoot.enabled) this.cardRoot.enabled = true
    this.refreshLayout()
  }

  /** Live angle readout: only the label text changes (no relayout). */
  setMotionReadout(label: string): void {
    if (!this.motionLabel || !this.motion || this.motion.fixedNote || this.motion.label === null) return
    if (this.motionLabel.text !== label) this.motionLabel.text = label
    this.motion.label = label
  }

  hide(): void {
    this.current = null
    this.motion = null
    this.nav = null
    if (this.cardRoot && this.cardRoot.enabled) this.cardRoot.enabled = false
  }

  isVisible(): boolean {
    return !!this.cardRoot && this.cardRoot.isEnabledInHierarchy && this.current !== null
  }

  getContent(): CardContent | null {
    return this.current
  }

  getMotionView(): CardMotionView | null {
    return this.motion
  }

  getNavView(): CardNavView | null {
    return this.nav
  }

  /** Label shown on the motion row (fixed note or live readout). */
  getMotionLabel(): string | null {
    if (!this.isVisible() || !this.motionLabel || !this.rows["Card_MotionLabel"]?.enabled) return null
    return this.motionLabel.text
  }

  getPlayPauseLabel(): string | null {
    const b = this.buttons["Btn_MotionPlayPause"]
    return this.isVisible() && b && this.rows["Card_MotionControlRow"].enabled ? b.label.text : null
  }

  isHostShown(name: string): boolean {
    const o = this.buttons[name]?.host ?? this.rows[name]
    return this.isVisible() && !!o && o.isEnabledInHierarchy
  }

  /** Stable button names (LEAF). */
  getButtonNames(): string[] {
    return Object.keys(this.buttons)
  }

  /** Current card height in cm at unit scale. */
  getHeight(): number {
    return this.height || this.computeHeight(true, true)
  }

  // ---- Internals ---------------------------------------------------------------

  private emit(a: CardAction, hostName: string): void {
    if (!UIPressGuard.accept()) {
      print(`[InfoCard] ${hostName} ignored (press cooldown)`)
      return
    }
    print(`[InfoCard] ${hostName} pressed`)
    for (const h of this.actionHandlers.slice()) h(a)
  }

  private addButton(host: SceneObject, label: string, size: number, action: CardAction): CardButton {
    const item = host.createComponent(FlexItem.getTypeName()) as FlexItem
    item.flexShrink = 0
    const button = host.createComponent(Button.getTypeName()) as Button
    button.setVariant({theme: "System3", shape: "Rectangle", style: "Secondary"})
    button.size = new vec3(BTN_W, BTN_H, 1)
    button.initialize()
    const c = addContentToElement(host, {text: label, textSize: size})
    c.useTextColorOverride = true
    c.textColorOverride = TEXT_COLOR
    // Wire synchronously right after initialize() (UIKit lifecycle rule).
    button.onTriggerUp.add(() => this.emit(action, host.name))
    return {host, label: c}
  }

  private buildRow(row: SceneObject): void {
    const item = row.createComponent(FlexItem.getTypeName()) as FlexItem
    item.overrideWidth = CONTENT_W
    item.overrideHeight = BTN_H
    item.flexShrink = 0
    const layout = row.createComponent(FlexLayout.getTypeName()) as FlexLayout
    layout.direction = FlexDirection.Row
    layout.justifyContent = FlexJustify.Center
    layout.alignItems = FlexAlign.Center
    layout.columnGap = BTN_GAP
  }

  private addText(host: SceneObject, h: number, size: number, color: vec4): ElementContent {
    const item = host.createComponent(FlexItem.getTypeName()) as FlexItem
    item.overrideWidth = CONTENT_W
    item.overrideHeight = h
    item.flexShrink = 0
    const c = addContentToElement(host, {
      text: " ",
      textSize: size,
      textAlignment: TextAlignment.Left,
      sizeOverride: new vec2(CONTENT_W, h)
    })
    c.useTextColorOverride = true
    c.textColorOverride = color
    return c
  }

  private refreshLayout(): void {
    for (const n of ["Card_NavRow", "Card_MotionSelectRow", "Card_MotionControlRow", "Card_ActionRow"]) {
      ;(this.rows[n]?.getComponent(FlexLayout.getTypeName()) as FlexLayout | null)?.refreshChildren()
    }
    this.column?.refreshChildren()
  }

  /** Sums the enabled rows (text + button rows) and their gaps. */
  private computeHeight(withNote: boolean, withNav: boolean): number {
    const rows = [TITLE_H, SUBTITLE_H, BADGE_H, DESC_H, BTN_H] // action row always shown (Close)
    if (withNote) rows.push(NOTE_H)
    if (withNav) rows.push(BTN_H)
    if (!this.built) {
      rows.push(MOTION_LABEL_H, MOTION_SUB_H, BTN_H, BTN_H)
    } else {
      if (this.rows["Card_MotionLabel"]?.enabled) rows.push(MOTION_LABEL_H)
      if (this.rows["Card_MotionSub"]?.enabled) rows.push(MOTION_SUB_H)
      if (this.rows["Card_MotionSelectRow"]?.enabled) rows.push(BTN_H)
      if (this.rows["Card_MotionControlRow"]?.enabled) rows.push(BTN_H)
    }
    return 2 * PAD + rows.reduce((s, r) => s + r, 0) + (rows.length - 1) * GAP
  }

  private setEnabled(o: SceneObject | null | undefined, on: boolean): void {
    if (o && o.enabled !== on) o.enabled = on
  }

  private findChild(root: SceneObject, name: string): SceneObject | null {
    for (let i = 0; i < root.getChildrenCount(); i++) {
      const c = root.getChild(i)
      if (c.name === name) return c
      const deep = this.findChild(c, name)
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
