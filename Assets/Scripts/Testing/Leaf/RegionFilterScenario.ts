import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {AnatomyLabTestDriver, PELVIS_REGION_ID, sorted} from "./AnatomyLabTestDriver"

/**
 * §6.4 #4: Regions -> Pelvis -> Isolate -> only pelvis + alsoShownIn units; Show All restores all 271.
 * v2: the same Isolate / Show All round trip for every one of the 9 regions.
 */
@component
export class RegionFilterScenario extends Scenario {
  async run(): Promise<void> {
    const t = new AnatomyLabTestDriver("t4_region_filter")
    await t.waitForCleanPlacing()
    await t.waitForPlacement()

    const expected = sorted(t.api.getRegionGroupIds(PELVIS_REGION_ID))
    // v2: 4 pelvis units + hip labra L/R, pubic symphysis and sacrococcygeal joint (alsoShownInRegionIds).
    expect(expected.length, "pelvis region units (primary + alsoShownInRegionIds)").toBe(8)

    let s = await t.isolateRegion(PELVIS_REGION_ID)
    expect(s.state).toBe("REGION_FILTER")
    expect(s.activeRegionId).toBe(PELVIS_REGION_ID)
    expect(s.filterStyle).toBe("isolate")
    expect(sorted(s.activeGroupIds), "active groups = pelvis members").toEqual(expected)
    expect(sorted(s.pickableGroupIds), "pickable groups = pelvis members").toEqual(expected)
    expect(s.activeGroupCount).toBe(expected.length)
    // Isolated region: its `list` units (sacrococcygeal joint) become pickable too.
    expect(s.pickableGroupCount).toBe(expected.length)
    expect(s.dockVisible, "dock back after Isolate").toBe(true)
    t.log("ISOLATED", {...t.summary(s), activeGroupIds: sorted(s.activeGroupIds)})

    await t.press("Btn_Regions")
    await t.waitFor("Regions panel open", (x) => x.regionsPanelOpen)
    await t.press("Btn_FullBody")
    s = await t.waitFor("Show All", (x) => x.activeRegionId === null && !x.regionsPanelOpen)
    t.expectFullComparing(s, "after Show All")
    t.log("SHOW_ALL", t.summary(s))

    // v2: all 9 regions, each isolated then restored with Show All.
    const regionIds = t.api.getRegionIds()
    expect(regionIds.length, "9 regions").toBe(9)
    const counts: Record<string, number> = {}
    for (const regionId of regionIds) {
      const members = sorted(t.api.getRegionGroupIds(regionId))
      expect(members.length > 0, `${regionId} has units`).toBe(true)
      s = await t.isolateRegion(regionId)
      expect(s.activeRegionId).toBe(regionId)
      expect(sorted(s.activeGroupIds), `${regionId}: active = members`).toEqual(members)
      expect(sorted(s.pickableGroupIds), `${regionId}: pickable = members`).toEqual(members)
      counts[regionId] = s.activeGroupCount
      await t.press("Btn_Regions")
      await t.waitFor("Regions panel open", (x) => x.regionsPanelOpen)
      await t.press("Btn_FullBody")
      s = await t.waitFor(`Show All after ${regionId}`, (x) => x.activeRegionId === null && !x.regionsPanelOpen)
      t.expectFullComparing(s, `Show All after ${regionId}`)
    }
    t.log("ALL_REGIONS", {counts, restored: s.activeGroupCount})
  }
}
