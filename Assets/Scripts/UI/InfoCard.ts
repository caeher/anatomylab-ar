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
const TITLE_H = 3.4
const SUBTITLE_H = 2.6
const BADGE_H = 2.0
const DESC_H = 3.8
const NOTE_H = 3.8
const CLOSE_W = 10
const CLOSE_H = 4.4
const CONTENT_Z = 0.3

/**
 * The single bilingual info card (design brief "Visual style", architecture §3.4).
 * Shows: EN title, ES subtitle, region badge, one EN description line and an optional
 * sex-difference note, plus `Close`.
 *
 * Hosts are authored in Scene.scene (InfoCard, InfoCard_Backing, InfoCard_Content, Card_* rows,
 * Btn_CardClose); this script attaches UIKit components at runtime. It has no experience logic:
 * the presenter decides when to show it and where; Close is reported through `onClose`.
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
  private closeHandlers: Array<() => void> = []
  private current: CardContent | null = null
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
    if (missing.length > 0) {
      print(`[InfoCard] ERROR: missing inputs: ${missing.join(", ")}`)
      return false
    }
    this.built = true
    const fullH = this.computeHeight(true)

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

    const closeItem = this.btnClose.createComponent(FlexItem.getTypeName()) as FlexItem
    closeItem.flexShrink = 0
    const button = this.btnClose.createComponent(Button.getTypeName()) as Button
    button.setVariant({theme: "System3", shape: "Rectangle", style: "Secondary"})
    button.size = new vec3(CLOSE_W, CLOSE_H, 1)
    button.initialize()
    const label = addContentToElement(this.btnClose, {text: "Close", textSize: 40})
    label.useTextColorOverride = true
    label.textColorOverride = TEXT_COLOR
    button.onTriggerUp.add(() => {
      if (!UIPressGuard.accept()) {
        print("[InfoCard] Btn_CardClose ignored (press cooldown)")
        return
      }
      print("[InfoCard] Btn_CardClose pressed")
      for (const h of this.closeHandlers.slice()) h()
    })

    this.column.refreshChildren()
    return true
  }

  onClose(handler: () => void): void {
    this.closeHandlers.push(handler)
  }

  /** Replaces the content (never stacks a second card) and shows the card. */
  show(content: CardContent): void {
    if (!this.build()) return
    this.current = content
    this.title!.text = content.title
    this.subtitle!.text = content.subtitle
    this.badge!.text = content.regionBadge
    this.description!.text = content.description
    const hasNote = !!content.dimorphismNote
    this.note!.text = content.dimorphismNote ?? ""
    if (this.noteRow.enabled !== hasNote) this.noteRow.enabled = hasNote
    this.height = this.computeHeight(hasNote)
    this.backingRect!.size = new vec2(CARD_W, this.height)
    this.column!.height = this.height - 2 * PAD
    if (!this.cardRoot.enabled) this.cardRoot.enabled = true
    this.column!.refreshChildren()
  }

  hide(): void {
    this.current = null
    if (this.cardRoot && this.cardRoot.enabled) this.cardRoot.enabled = false
  }

  isVisible(): boolean {
    return !!this.cardRoot && this.cardRoot.isEnabledInHierarchy && this.current !== null
  }

  getContent(): CardContent | null {
    return this.current
  }

  /** Current card height in cm at unit scale. */
  getHeight(): number {
    return this.height || this.computeHeight(true)
  }

  // ---- Internals ---------------------------------------------------------------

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

  private computeHeight(withNote: boolean): number {
    const rows = [TITLE_H, SUBTITLE_H, BADGE_H, DESC_H, CLOSE_H]
    if (withNote) rows.push(NOTE_H)
    return 2 * PAD + rows.reduce((s, r) => s + r, 0) + (rows.length - 1) * GAP
  }

  private setLocalZ(obj: SceneObject, z: number): void {
    const t = obj.getTransform()
    const p = t.getLocalPosition()
    t.setLocalPosition(new vec3(p.x, p.y, z))
  }
}
