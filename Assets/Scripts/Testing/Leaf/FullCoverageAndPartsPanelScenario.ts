import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {AnatomyCatalogService} from "../../Data/AnatomyCatalogService"
import {TestSnapshot} from "../TestHooks"
import {AnatomyLabTestDriver, FEMALE_ROOT, MALE_ROOT, sorted, TOTAL_GROUPS, TOTAL_PIVOTS} from "./AnatomyLabTestDriver"

const HEAD_NECK = "region_01_head_neck"
const HANDS = "region_05_hands"
const HAND_SET_L = "set_hand_L"
/** `list` unit (not pinchable on the body): hidden inside the left temporal bone (§8.3 reveal). */
const OSSICLES_L = "grp_ear_ossicles_L"
const OSSICLES_R = "grp_ear_ossicles_R"
/** Last unit of the 27-unit left hand set: on page 3 / 3 of the Bones list. */
const D5_DISTAL_L = "grp_hand_d5_distal_L"

/**
 * §8.13 #7 (coverage) + #8 (reachability, sampled): 273/273 units and 137/137 pivots indexed on
 * both skeletons; the Bones list (Btn_Bones) reaches an internal `list` unit that triggers the
 * occlusion reveal and a tiny hand bone on a later page, each with a linked selection on both
 * skeletons and a single bilingual card; card neighbours (Btn_PrevUnit / Btn_NextUnit) and
 * `Select all` work. Every change is a real press.
 */
@component
export class FullCoverageAndPartsPanelScenario extends Scenario {
  async run(): Promise<void> {
    const t = new AnatomyLabTestDriver("t7_coverage_parts_panel")
    await t.waitForCleanPlacing()
    let s = await t.waitForPlacement()

    // ---- #7 Coverage ---------------------------------------------------------------
    expect(TOTAL_GROUPS, "catalog units").toBe(273)
    expect(TOTAL_PIVOTS, "catalog pivots").toBe(137)
    expect(s.indexedUnits, "indexedUnits male / female").toEqual({male: TOTAL_GROUPS, female: TOTAL_GROUPS})
    expect(s.missingUnitIds, "no catalog unit missing on either skeleton").toEqual([])
    expect(s.indexedPivots, "indexedPivots male / female").toEqual({male: TOTAL_PIVOTS, female: TOTAL_PIVOTS})
    expect(s.articulation.ready, "articulation ready").toBe(true)
    expect(s.articulation.indexedPivots, "rest transforms saved per skeleton").toEqual({male: TOTAL_PIVOTS, female: TOTAL_PIVOTS})
    expect(s.activeGroupCount, "all units shown in Side-by-Side").toBe(TOTAL_GROUPS)
    expect(s.activeDrawBatches.male, "male skeleton batched (draw calls)").toBeGreaterThan(0)
    expect(s.activeDrawBatches.female, "female skeleton batched (draw calls)").toBeGreaterThan(0)
    expect(s.activeDrawBatches.male, "male draw calls far below 273 units").toBeLessThan(TOTAL_GROUPS)
    expect(s.activeDrawBatches.female, "female draw calls far below 273 units").toBeLessThan(TOTAL_GROUPS)
    t.log("COVERAGE", {
      indexedUnits: s.indexedUnits,
      indexedPivots: s.indexedPivots,
      missing: s.missingUnitIds.length,
      activeDrawBatches: s.activeDrawBatches
    })

    // ---- Bones list: the 9 regions ---------------------------------------------------
    await t.press("Btn_Bones")
    s = await t.waitFor("Bones panel open", (x) => x.partsPanel.open)
    expect(s.partsPanel.level, "opens on the region list").toBe("regions")
    expect(s.partsPanel.items.map((i) => i.id), "9 regions in catalog order").toEqual(t.api.getRegionIds())
    expect(s.partsPanel.items.map((i) => i.hostName), "Btn_Part_0..8").toEqual(
      [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => `Btn_Part_${i}`)
    )
    expect(s.dockVisible, "the Bones panel replaces the dock").toBe(false)
    expect(s.regionsPanelOpen, "never two panels at once").toBe(false)

    // ---- Head & neck -> ear ossicles (internal `list` unit, occlusion reveal) --------
    await t.openPartsItem(HEAD_NECK)
    s = await t.waitFor("head & neck level", (x) => x.partsPanel.level === "region" && x.partsPanel.regionId === HEAD_NECK)
    t.log("HEAD_NECK", {title: s.partsPanel.title, items: s.partsPanel.items.map((i) => i.id)})
    await t.openPartsItem(OSSICLES_L)
    s = await t.waitFor("ossicles L selected", (x) => x.selectedGroupId === OSSICLES_L && x.visibleCardCount === 1)
    this.expectLinkedSelection(s, OSSICLES_L)
    expect(s.revealHiddenIds, "temporal bone hidden to reveal the ossicles").toEqual(AnatomyCatalogService.getRevealHides(OSSICLES_L))
    expect(s.revealHiddenIds.length, "one occluder hidden").toBe(1)
    expect(s.partsPanel.open, "list stays open after picking").toBe(true)
    expect(s.card.navVisible, "card neighbour arrows").toBe(true)
    const nOss = AnatomyCatalogService.neighbors(OSSICLES_L)
    expect(s.card.nextUnitId, "card next = catalog neighbour").toBe(nOss.next)
    expect(s.card.prevUnitId, "card prev = catalog neighbour").toBe(nOss.prev)
    t.log("OSSICLES_L", {...t.summary(s), reveal: s.revealHiddenIds, prev: s.card.prevUnitId, next: s.card.nextUnitId})

    await t.press("Btn_NextUnit")
    s = await t.waitFor("next unit (ossicles R)", (x) => x.selectedGroupId === OSSICLES_R && x.visibleCardCount === 1)
    expect(nOss.next, "catalog next of ossicles L").toBe(OSSICLES_R)
    this.expectLinkedSelection(s, OSSICLES_R)
    expect(s.revealHiddenIds, "reveal follows the selection").toEqual(AnatomyCatalogService.getRevealHides(OSSICLES_R))
    await t.press("Btn_PrevUnit")
    s = await t.waitFor("prev unit (ossicles L)", (x) => x.selectedGroupId === OSSICLES_L)
    this.expectLinkedSelection(s, OSSICLES_L)

    // ---- Hands -> left hand set -> page 3 -> little distal phalanx -------------------
    await t.press("Btn_PartsBack")
    s = await t.waitFor("back to regions", (x) => x.partsPanel.level === "regions")
    await t.openPartsItem(HANDS)
    s = await t.waitFor("hands level", (x) => x.partsPanel.level === "region" && x.partsPanel.regionId === HANDS)
    await t.openPartsItem(HAND_SET_L)
    s = await t.waitFor("left hand set level", (x) => x.partsPanel.level === "set" && x.partsPanel.setId === HAND_SET_L)
    const handUnits = AnatomyCatalogService.getSet(HAND_SET_L)?.unitIds ?? []
    expect(handUnits.length, "left hand set units").toBe(27)
    expect(s.partsPanel.pages, "27 units = 3 pages of 9").toBe(3)
    expect(s.partsPanel.selectAllVisible, "Select all shown for a set").toBe(true)
    await t.openPartsItem(D5_DISTAL_L)
    s = await t.waitFor("d5 distal L selected", (x) => x.selectedGroupId === D5_DISTAL_L && x.visibleCardCount === 1)
    expect(s.partsPanel.page, "found on the last page").toBe(2)
    this.expectLinkedSelection(s, D5_DISTAL_L)
    const nD5 = AnatomyCatalogService.neighbors(D5_DISTAL_L)
    expect(s.card.prevUnitId).toBe(nD5.prev)
    expect(s.card.nextUnitId, "wraps to the first unit of the set").toBe(handUnits[0])
    expect(s.card.selectSetVisible, "Whole group offered for a set unit").toBe(true)
    t.log("D5_DISTAL_L", {...t.summary(s), page: s.partsPanel.page, prev: s.card.prevUnitId, next: s.card.nextUnitId})

    await t.press("Btn_PrevUnit")
    s = await t.waitFor("prev unit in the set", (x) => x.selectedGroupId === nD5.prev)
    this.expectLinkedSelection(s, nD5.prev as string)
    await t.press("Btn_NextUnit")
    s = await t.waitFor("next unit in the set", (x) => x.selectedGroupId === D5_DISTAL_L)

    // ---- Select all: the whole set, highlighted on both skeletons --------------------
    await t.press("Btn_PartsSelectAll")
    s = await t.waitFor("left hand set selected", (x) => x.selectedGroupId === HAND_SET_L && x.visibleCardCount === 1)
    expect(s.state).toBe("INSPECTING")
    expect(s.highlightedNodes.length, "27 units x 2 skeletons highlighted").toBe(handUnits.length * 2)
    expect(sorted(Array.from(new Set(s.highlightedNodes))), "highlight = set units").toEqual(sorted(handUnits))
    expect(s.cardTitle, "set card title").toBe(AnatomyCatalogService.formatCardTitle(HAND_SET_L))
    t.log("SET_SELECTED", {selected: s.selectedGroupId, highlighted: s.highlightedNodes.length, card: s.cardTitle})

    // ---- Close the list: Back x3 (set -> region -> regions -> closed) ----------------
    await t.press("Btn_PartsBack")
    await t.waitFor("region level", (x) => x.partsPanel.level === "region")
    await t.press("Btn_PartsBack")
    await t.waitFor("regions level", (x) => x.partsPanel.level === "regions")
    await t.press("Btn_PartsBack")
    s = await t.waitFor("Bones panel closed", (x) => !x.partsPanel.open && x.dockVisible)
    expect(s.selectedGroupId, "selection kept after closing the list").toBe(HAND_SET_L)
    expect(s.visibleCardCount).toBe(1)
    t.log("RESULT", t.summary(s))
  }

  /** Linked selection: 2 highlighted nodes (one per skeleton) and one bilingual card. */
  private expectLinkedSelection(s: TestSnapshot, unitId: string): void {
    expect(s.state, `${unitId}: state`).toBe("INSPECTING")
    expect(s.highlightedNodes, `${unitId}: 2 highlighted nodes`).toEqual([unitId, unitId])
    expect(sorted(s.highlightedNodePaths), `${unitId}: one per skeleton`).toEqual(
      sorted([`${MALE_ROOT}/${unitId}`, `${FEMALE_ROOT}/${unitId}`])
    )
    expect(s.visibleCardCount, `${unitId}: one card`).toBe(1)
    expect(s.cardTitle, `${unitId}: English title`).toBe(AnatomyCatalogService.formatCardTitle(unitId))
    expect(s.cardSubtitle, `${unitId}: Spanish subtitle`).toBe(AnatomyCatalogService.formatCardSubtitle(unitId))
  }
}
