import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {AnatomyLabTestDriver, HIP_L, PELVIS_REGION_ID, TOTAL_GROUPS} from "./AnatomyLabTestDriver"

/** §6.4 #6: Reset from INSPECTING and from REGION_FILTER -> clean PLACING; re-placement works. */
@component
export class ResetScenario extends Scenario {
  async run(): Promise<void> {
    const t = new AnatomyLabTestDriver("t6_reset")
    await t.waitForCleanPlacing()
    await t.waitForPlacement()

    // From INSPECTING.
    await t.pinchGroup(HIP_L, "female")
    await t.waitFor("INSPECTING", (x) => x.state === "INSPECTING" && x.visibleCardCount === 1)
    await t.press("Btn_Reset")
    let s = await t.waitFor("PLACING after Reset", (x) => x.state === "PLACING")
    t.expectCleanPlacing(s, "Reset from INSPECTING")
    t.log("RESET_FROM_INSPECTING", t.summary(s))

    s = await t.waitForPlacement()
    t.expectFullComparing(s, "re-placement #1")
    expect(s.anchorScale).toEqual([1, 1, 1])
    t.log("REPLACED_1", t.summary(s))

    // From REGION_FILTER.
    s = await t.isolateRegion(PELVIS_REGION_ID)
    expect(s.state).toBe("REGION_FILTER")
    await t.press("Btn_Reset")
    s = await t.waitFor("PLACING after Reset", (x) => x.state === "PLACING")
    t.expectCleanPlacing(s, "Reset from REGION_FILTER")
    t.log("RESET_FROM_REGION_FILTER", t.summary(s))

    s = await t.waitForPlacement()
    t.expectFullComparing(s, "re-placement #2")
    expect(s.anchorScale).toEqual([1, 1, 1])
    expect(s.activeGroupCount).toBe(TOTAL_GROUPS)
    t.log("REPLACED_2", t.summary(s))
  }
}
