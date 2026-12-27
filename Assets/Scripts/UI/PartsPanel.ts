import {Button} from "UIKit.lspkg/Scripts/Components/Button/Button"
import {ElementContent} from "UIKit.lspkg/Scripts/Components/Content/ElementContent"
import {addContentToElement} from "UIKit.lspkg/Scripts/Components/Content/ElementContentFactory"
import {FlexItem} from "UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexItem"
import {FlexLayout} from "UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexLayout"
import {FlexAlign, FlexDirection, FlexJustify} from "UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexTypes"
import {CanvasController} from "UIKit.lspkg/Scripts/Utility/CanvasController"
import {RoundedRectangle} from "UIKit.lspkg/Scripts/Visuals/RoundedRectangle/RoundedRectangle"
import {ExperienceStateMachine} from "../App/ExperienceStateMachine"
import {ExperienceContext, PartsPanelSnapshot} from "../App/ExperienceTypes"
import {AnatomyCatalogService} from "../Data/AnatomyCatalogService"
import {UIPressGuard} from "./UIPressGuard"

const TEXT_COLOR = new vec4(0xf2 / 255, 0xf5 / 255, 0xf7 / 255, 1) // #F2F5F7
const ACCENT_COLOR = new vec4(0x8c / 255, 0xf2 / 255, 0xff / 255, 1) // #8CF2FF
const BACKING_COLOR = new vec4(0x27 / 255, 0x34 / 255, 0x3d / 255, 0.88) // #27343D

// Same footprint and buttons as the dock / Regions panel (§8.3: 3 x 3 grid of 11.4 x 4.6 cm).
const PANEL_W = 40
const CONTENT_W = 37
const BUTTON_W = 11.4
const BUTTON_H = 4.6
const ROW_GAP = 1.1
const HEADER_H = 4.6
const TITLE_W = CONTENT_W - BUTTON_W - ROW_GAP
const PANEL_PAD = 1.2
const PANEL_H = 2 * PANEL_PAD + HEADER_H + 4 * BUTTON_H + 4 * ROW_GAP
const CONTENT_Z = 0.3
const GRID = 9
/** Longest label that fits an 11.4 cm button on two lines at the item text size. */
const MAX_LABEL = 26

type Level = "regions" | "region" | "set"
type ItemKind = "region" | "set" | "unit"

interface Item {
  kind: ItemKind
  id: string
  label: string
}

interface Slot {
  host: SceneObject
  label: ElementContent
  item: Item | null
}

/**
 * `Bones` panel (docs/architecture.md §8.3, path 2): the guaranteed way to reach ALL 273 units,
 * including the 19 hidden / tiny `list` units (ear ossicles, conchae, sesamoids…).
 *
 * - Replaces the dock in the same spot, like `Regions`: never two panels at once (the presenter
 *   swaps them).
 * - Three levels: the 9 regions -> a region's sets and set-less units -> a set's units, with
 *   `Select all` for the set. `Back` goes up one level and closes from the top.
 * - 3 x 3 grid with `< Prev` / `Next >` paging. The 9 buttons (`Btn_Part_0..8`) are reused between
 *   pages; nothing is created per unit.
 * - Units appear in every region that lists them (`alsoShownInRegionIds`).
 *
 * Host SceneObjects are authored in Scene.scene (PartsPanel, Parts_Backing, Parts_Content,
 * Parts_Header > Parts_Title + Btn_PartsSelectAll, Parts_Row1..3 > Btn_Part_0..8,
 * Parts_RowNav > Btn_PartsBack / Btn_PartsPrev / Btn_PartsNext). Buttons only emit commands.
 */
@component
export class PartsPanel extends BaseScriptComponent {
  @input
  @hint("PartsPanel root (toggled as one host)")
  panelRoot: SceneObject

  @input panelBacking: SceneObject
  @input panelContent: SceneObject

  private stateMachine: ExperienceStateMachine | null = null
  private built = false
  private open = false
  private level: Level = "regions"
  private regionId: string | null = null
  private setId: string | null = null
  private page = 0
  private items: Item[] = []
  private slots: Slot[] = []
  private title: ElementContent | null = null
  private selectAllHost: SceneObject | null = null
  private prevHost: SceneObject | null = null
  private nextHost: SceneObject | null = null
  private rows: SceneObject[] = []
  private closeHandlers: Array<() => void> = []

  /** Called by the presenter from AppBootstrap's OnStart. */
  init(stateMachine: ExperienceStateMachine): boolean {
    this.stateMachine = stateMachine
    return this.build()
  }

  onClose(handler: () => void): void {
    this.closeHandlers.push(handler)
  }

  isOpen(): boolean {
    return this.open && !!this.panelRoot && this.panelRoot.isEnabledInHierarchy
  }

  /**
   * Opens at the most useful level: the selected unit's set, else the active region, else the region
   * list. The presenter positions the panel where the dock was.
   */
  show(ctx: Readonly<ExperienceContext>): void {
    if (!this.build()) return
    const sel = ctx.selectedGroupId
    const unit = sel ? AnatomyCatalogService.getUnit(sel) : null
    if (unit && unit.setId) this.goSet(unit.setId, unit.regionId)
    else if (unit) this.goRegion(ctx.regionId ?? unit.regionId)
    else if (ctx.regionId) this.goRegion(ctx.regionId)
    else this.goRegions()
    this.open = true
    if (!this.panelRoot.enabled) this.panelRoot.enabled = true
    this.render()
  }

  hide(): void {
    this.open = false
    if (this.panelRoot && this.panelRoot.enabled) this.panelRoot.enabled = false
  }

  /** Re-highlights the selected item (selection changed while open). */
  refresh(): void {
    if (this.open) this.render()
  }

  getSnapshot(): PartsPanelSnapshot {
    return {
      open: this.isOpen(),
      level: this.level,
      regionId: this.regionId,
      setId: this.setId,
      title: this.title ? this.title.text : "",
      page: this.page,
      pages: this.pageCount(),
      items: this.isOpen()
        ? this.slots.filter((s) => s.item && s.host.enabled).map((s) => {
            const it = s.item as Item
            return {hostName: s.host.name, id: it.id, kind: it.kind, label: it.label}
          })
        : [],
      selectAllVisible: this.isOpen() && !!this.selectAllHost && this.selectAllHost.enabled
    }
  }

  /** Stable button names (LEAF). */
  getButtonNames(): string[] {
    const names = this.slots.map((s) => s.host.name)
    for (const n of ["Btn_PartsSelectAll", "Btn_PartsBack", "Btn_PartsPrev", "Btn_PartsNext"]) names.push(n)
    return names
  }

  // ---- Build ---------------------------------------------------------------------

  private build(): boolean {
    if (this.built) return true
    if (!this.panelRoot || !this.panelBacking || !this.panelContent) {
      print("[PartsPanel] ERROR: panelRoot, panelBacking and panelContent are required")
      return false
    }
    const find = (name: string) => this.findChild(this.panelRoot, name)
    const header = find("Parts_Header")
    const titleHost = find("Parts_Title")
    const selectAll = find("Btn_PartsSelectAll")
    const rowNav = find("Parts_RowNav")
    const back = find("Btn_PartsBack")
    const prev = find("Btn_PartsPrev")
    const next = find("Btn_PartsNext")
    const rows = ["Parts_Row1", "Parts_Row2", "Parts_Row3"].map(find)
    const hosts: (SceneObject | null)[] = []
    for (let i = 0; i < GRID; i++) hosts.push(find(`Btn_Part_${i}`))
    const missing: string[] = []
    const need: Array<[string, SceneObject | null]> = [
      ["Parts_Header", header],
      ["Parts_Title", titleHost],
      ["Btn_PartsSelectAll", selectAll],
      ["Parts_RowNav", rowNav],
      ["Btn_PartsBack", back],
      ["Btn_PartsPrev", prev],
      ["Btn_PartsNext", next],
      ["Parts_Row1", rows[0]],
      ["Parts_Row2", rows[1]],
      ["Parts_Row3", rows[2]]
    ]
    hosts.forEach((h, i) => need.push([`Btn_Part_${i}`, h]))
    for (const [n, o] of need) if (!o) missing.push(n)
    if (missing.length > 0) {
      print(`[PartsPanel] ERROR: missing hosts: ${missing.join(", ")}`)
      return false
    }
    this.built = true

    new CanvasController(this.panelRoot).ensure(new vec2(PANEL_W, PANEL_H))
    const backing = this.panelBacking.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle
    backing.size = new vec2(PANEL_W, PANEL_H)
    backing.cornerRadius = 1.6
    backing.backgroundColor = BACKING_COLOR
    this.setLocalZ(this.panelBacking, 0)

    this.setLocalZ(this.panelContent, CONTENT_Z)
    const column = this.panelContent.createComponent(FlexLayout.getTypeName()) as FlexLayout
    column.direction = FlexDirection.Column
    column.width = CONTENT_W
    column.height = PANEL_H - 2 * PANEL_PAD
    column.justifyContent = FlexJustify.Center
    column.alignItems = FlexAlign.Center
    column.rowGap = ROW_GAP

    this.rows = [header as SceneObject, ...(rows as SceneObject[]), rowNav as SceneObject]
    for (const r of this.rows) this.buildRow(r)

    const titleItem = (titleHost as SceneObject).createComponent(FlexItem.getTypeName()) as FlexItem
    titleItem.overrideWidth = TITLE_W
    titleItem.overrideHeight = HEADER_H
    titleItem.flexShrink = 0
    this.title = addContentToElement(titleHost as SceneObject, {
      text: "Bones",
      textSize: 28,
      sizeOverride: new vec2(TITLE_W, HEADER_H)
    })
    this.title.useTextColorOverride = true
    this.title.textColorOverride = ACCENT_COLOR

    this.selectAllHost = selectAll
    this.addButton(selectAll as SceneObject, "Select all", 30, () => this.pickSelectAll())
    hosts.forEach((h, i) => {
      const label = this.addButton(h as SceneObject, " ", 28, () => this.pickSlot(i))
      this.slots.push({host: h as SceneObject, label, item: null})
    })
    this.addButton(back as SceneObject, "Back", 32, () => this.goBack())
    this.prevHost = prev
    this.nextHost = next
    this.addButton(prev as SceneObject, "< Prev", 32, () => this.turnPage(-1))
    this.addButton(next as SceneObject, "Next >", 32, () => this.turnPage(1))

    for (const r of this.rows) (r.getComponent(FlexLayout.getTypeName()) as FlexLayout).refreshChildren()
    column.refreshChildren()
    print(`[PartsPanel] built with ${this.slots.length} reusable item buttons`)
    return true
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

  private addButton(host: SceneObject, label: string, size: number, onPress: () => void): ElementContent {
    const item = host.createComponent(FlexItem.getTypeName()) as FlexItem
    item.flexShrink = 0
    const button = host.createComponent(Button.getTypeName()) as Button
    button.setVariant({theme: "System3", shape: "Rectangle", style: "Secondary"})
    button.size = new vec3(BUTTON_W, BUTTON_H, 1)
    button.initialize()
    const content = addContentToElement(host, {text: label, textSize: size})
    content.useTextColorOverride = true
    content.textColorOverride = TEXT_COLOR
    button.onTriggerUp.add(() => {
      if (!UIPressGuard.accept()) {
        print(`[PartsPanel] ${host.name} ignored (press cooldown)`)
        return
      }
      print(`[PartsPanel] ${host.name} pressed`)
      onPress()
    })
    return content
  }

  // ---- Navigation ----------------------------------------------------------------

  private goRegions(): void {
    this.level = "regions"
    this.regionId = null
    this.setId = null
    this.page = 0
    this.items = AnatomyCatalogService.getRegions().map((r) => ({
      kind: "region" as ItemKind,
      id: r.id,
      label: AnatomyCatalogService.getRegionShortLabel(r.id)
    }))
  }

  /** First level of a region: its sets, then its set-less units (§8.3). */
  private goRegion(regionId: string): void {
    this.level = "region"
    this.regionId = regionId
    this.setId = null
    this.page = 0
    const items: Item[] = AnatomyCatalogService.getSetsForRegion(regionId).map((s) => ({
      kind: "set" as ItemKind,
      id: s.setId,
      label: this.shorten(`${s.name.en} (${s.unitIds.length})`)
    }))
    for (const g of AnatomyCatalogService.getGroupsForRegion(regionId)) {
      if (g.setId) continue
      items.push({kind: "unit", id: g.groupId, label: this.shorten(g.name.en)})
    }
    this.items = items
  }

  private goSet(setId: string, regionId: string | null): void {
    const set = AnatomyCatalogService.getSet(setId)
    if (!set) return
    this.level = "set"
    this.regionId = regionId ?? set.regionId
    this.setId = setId
    this.page = 0
    this.items = set.unitIds.map((id) => ({
      kind: "unit" as ItemKind,
      id,
      label: this.shorten(AnatomyCatalogService.getUnit(id)?.name.en ?? id)
    }))
    // Open on the page that shows the selected unit.
    const sel = this.stateMachine?.getContext().selectedGroupId
    const i = sel ? this.items.findIndex((it) => it.id === sel) : -1
    if (i >= 0) this.page = Math.floor(i / GRID)
  }

  private goBack(): void {
    if (this.level === "set" && this.regionId) this.goRegion(this.regionId)
    else if (this.level === "region") this.goRegions()
    else {
      this.hide()
      for (const h of this.closeHandlers.slice()) h()
      return
    }
    this.render()
  }

  private turnPage(dir: number): void {
    const pages = this.pageCount()
    const next = Math.max(0, Math.min(pages - 1, this.page + dir))
    if (next === this.page) return
    this.page = next
    this.render()
  }

  private pickSlot(i: number): void {
    const item = this.slots[i]?.item
    const sm = this.stateMachine
    if (!item || !sm) return
    if (item.kind === "region") {
      // Browsing another region while a filter is active moves the filter there, so its units stay
      // visible (and selectable under `isolate`).
      const ctx = sm.getContext()
      if (ctx.regionId && ctx.regionId !== item.id) sm.setRegionFilter(item.id, ctx.filterStyle)
      this.goRegion(item.id)
      this.render()
      return
    }
    if (item.kind === "set") {
      this.goSet(item.id, this.regionId)
      this.render()
      return
    }
    this.select(item.id)
  }

  private pickSelectAll(): void {
    if (this.level === "set" && this.setId) this.select(this.setId)
  }

  /** Selecting from the list never toggles the current selection off. */
  private select(id: string): void {
    const sm = this.stateMachine
    if (!sm) return
    if (sm.getContext().selectedGroupId === id) {
      this.render()
      return
    }
    sm.selectGroup(id)
    this.render()
  }

  // ---- Render --------------------------------------------------------------------

  private pageCount(): number {
    return Math.max(1, Math.ceil(this.items.length / GRID))
  }

  private render(): void {
    if (!this.built) return
    const pages = this.pageCount()
    this.page = Math.max(0, Math.min(pages - 1, this.page))
    const selected = this.stateMachine?.getContext().selectedGroupId ?? null
    const activeRegion = this.stateMachine?.getContext().regionId ?? null
    const start = this.page * GRID
    this.slots.forEach((slot, i) => {
      const item = this.items[start + i] ?? null
      slot.item = item
      const show = item !== null
      if (slot.host.enabled !== show) slot.host.enabled = show
      if (!item) return
      slot.label.text = item.label
      const highlight = item.id === selected || (item.kind === "region" && item.id === activeRegion)
      slot.label.textColorOverride = highlight ? ACCENT_COLOR : TEXT_COLOR
    })
    // The grid keeps its geometry on every page (empty slots are simply hidden).
    this.setEnabled(this.selectAllHost, this.level === "set")
    this.setEnabled(this.prevHost, pages > 1)
    this.setEnabled(this.nextHost, pages > 1)

    let title = "Bones · pick a region"
    if (this.level === "region" && this.regionId) title = `${AnatomyCatalogService.getRegionShortLabel(this.regionId)} · bones`
    if (this.level === "set" && this.setId) title = AnatomyCatalogService.getSet(this.setId)?.name.en ?? this.setId
    if (pages > 1) title += `  ${this.page + 1}/${pages}`
    if (this.title) this.title.text = title

    for (const r of this.rows) (r.getComponent(FlexLayout.getTypeName()) as FlexLayout | null)?.refreshChildren()
    ;(this.panelContent.getComponent(FlexLayout.getTypeName()) as FlexLayout | null)?.refreshChildren()
  }

  // ---- Helpers -------------------------------------------------------------------

  /** Compact label: side as L / R, then truncated to fit the button. */
  private shorten(name: string): string {
    let s = name.replace(" · Left", " L").replace(" · Right", " R")
    if (s.length > MAX_LABEL) s = s.slice(0, MAX_LABEL - 1).trim() + "."
    return s
  }

  private setEnabled(o: SceneObject | null, on: boolean): void {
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
