import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {AnatomyLabTestDriver, HIP_L, PELVIS_REGION_ID, TOTAL_GROUPS} from "./AnatomyLabTestDriver"

const ULNA_L = "grp_arm_ulna_L"

/**
 * §6.4 #6: Reset from INSPECTING and from REGION_FILTER -> clean PLACING; re-placement works.
 * v2 (§8.13 #14): Reset while a joint is playing -> PLACING at the exact rest pose, same heights.
 */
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
    const heights = s.heightsCm

    // v2: from INSPECTING with a joint posed and playing.
    await t.pinchGroup(ULNA_L, "male")
    await t.waitFor("ulna selected", (x) => x.selectedGroupId === ULNA_L && x.visibleCardCount === 1)
    await t.press("Btn_MotionStepForward")
    await t.waitForIdleMotion("elbow posed", (x) => x.posed && x.maxJointErrorDeg > 1)
    await t.press("Btn_MotionPlayPause")
    s = await t.waitFor("playing", (x) => x.motion.playback === "playing")
    const seq = s.poseResetSeq
    await t.press("Btn_Reset")
    s = await t.waitFor("PLACING after Reset while playing", (x) => x.state === "PLACING")
    t.expectCleanPlacing(s, "Reset while playing")
    expect(s.poseResetSeq, "Reset counts as a pose reset").toBeGreaterThan(seq)
    expect(s.articulation.values, "no movement value left").toEqual({})
    expect(Object.keys(s.pivotAnglesDeg).length, "every pivot at rest").toBe(0)
    t.log("RESET_WHILE_PLAYING", {...t.summary(s), maxJointErrorDeg: s.maxJointErrorDeg})

    s = await t.waitForPlacement()
    t.expectFullComparing(s, "re-placement #3")
    expect(s.heightsCm.male, "same male height after a posed reset").toBeCloseTo(heights.male, 1)
    expect(s.heightsCm.female, "same female height after a posed reset").toBeCloseTo(heights.female, 1)
    expect(s.dockResetPoseVisible, "no Reset Pose at rest").toBe(false)
    t.log("REPLACED_3", t.summary(s))
  }
}
