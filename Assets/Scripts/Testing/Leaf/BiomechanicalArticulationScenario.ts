import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {findSceneObjectByName, nextFrame, sleep} from "Leaf.lspkg/Utils/common/Utils"
import {Vec3Tuple} from "../../App/ExperienceTypes"
import {AnatomyCatalogService} from "../../Data/AnatomyCatalogService"
import {SexKey} from "../../Data/AnatomyCatalogTypes"
import {stepTarget} from "../../Skeleton/PoseMath"
import {TestSnapshot} from "../TestHooks"
import {
  AnatomyLabTestDriver,
  distCm,
  FEMALE_ROOT,
  MALE_ROOT,
  REST_TOL_DEG,
  round,
  SYNC_TOL_DEG
} from "./AnatomyLabTestDriver"

const ULNA_L = "grp_arm_ulna_L"
const FOREARM_SET_L = "set_arm_forearm_L"
const ELBOW_FLEX_L = "mov_elbow_flexion_L"
const PRONATION_L = "mov_forearm_pronation_L"
const PIVOT_ELBOW_L = "pivot_elbow_L"
const PIVOT_FOREARM_L = "pivot_forearm_L"
/** Carried by the elbow (descendant of pivot_elbow_L). */
const DESCENDANT = "grp_hand_mc3_L"
/** Above the elbow: must not move when the elbow flexes. */
const UNRELATED = "grp_arm_humerus_L"
/** Live pivot angle vs the movement value (deg): drive axis is normalised, one pivot, no companions. */
const ANGLE_TOL_DEG = 0.5
/** Hand displacement for a 30° elbow flexion is ~15 cm; anything below this is not a real movement. */
const MIN_DESCENDANT_MOVE_CM = 5
const STATIC_TOL_CM = 0.05
const PLAY_SAMPLE_MS = 2000
/** Reset Pose eases in 0.4 s (PoseMath.RESET_POSE_SEC); allow press latency. */
const RESET_TIMEOUT_MS = 2000

const SEXES: SexKey[] = ["male", "female"]

interface RestAnchors {
  descendant: Record<SexKey, Vec3Tuple>
  unrelated: Record<SexKey, Vec3Tuple>
}

/**
 * §8.13 #10, #11, #13, #15: real card presses on the left ulna (elbow flexion) and the forearm set
 * (Btn_Motion_* switching). Proves the pivot turns within its reference range, carries its
 * descendants in world space while an unrelated bone stays still, keeps male and female identical
 * (also with the female hidden in Male mode), and that Reset Pose (dock and card) returns to the
 * exact rest pose, keeps the selection and re-batches the draw calls.
 */
@component
export class BiomechanicalArticulationScenario extends Scenario {
  async run(): Promise<void> {
    const t = new AnatomyLabTestDriver("t8_articulation")
    await t.waitForCleanPlacing()
    await t.waitForPlacement()

    const elbow = AnatomyCatalogService.getMovement(ELBOW_FLEX_L)
    const pronation = AnatomyCatalogService.getMovement(PRONATION_L)
    if (!elbow || !pronation) throw new Error("elbow / pronation movements missing from the catalog")
    const romAbs = Math.max(Math.abs(elbow.min), Math.abs(elbow.max))
    const elbowJoint = AnatomyCatalogService.getJoint("jnt_elbow_L")
    expect(elbowJoint !== null && elbowJoint.movedGroupIds.indexOf(DESCENDANT) >= 0, `${DESCENDANT} carried by the elbow`).toBe(true)
    expect(elbowJoint !== null && elbowJoint.movedGroupIds.indexOf(UNRELATED) < 0, `${UNRELATED} not carried by the elbow`).toBe(true)

    // ---- Select the ulna on the male skeleton (card follows the visible male later) ----
    await t.pinchGroup(ULNA_L, "male")
    let s = await t.waitFor("ulna selected", (x) => x.selectedGroupId === ULNA_L && x.visibleCardCount === 1)
    expect(s.state).toBe("INSPECTING")
    expect(s.cardSkeleton, "card on the picked male").toBe("male")
    expect(s.motion.movementId, "first movement of the ulna").toBe(ELBOW_FLEX_L)
    expect(s.motion.available).toEqual([ELBOW_FLEX_L])
    expect(s.motion.min).toBe(elbow.min)
    expect(s.motion.max).toBe(elbow.max)
    expect(s.card.motionVisible, "card motion controls").toBe(true)
    expect(s.card.selectSetVisible, "Whole group offered").toBe(true)
    this.expectRest(t, s, "before moving")
    const restBatchesUnit = {...s.activeDrawBatches}
    const rest = this.readAnchors(t)
    t.log("REST", {...t.summary(s), anchors: rest})

    // ---- #11 Step: + twice, - once --------------------------------------------------
    await t.press("Btn_MotionStepForward")
    s = await t.waitForIdleMotion("step +1", (x) => Math.abs(x.motion.value - elbow.step) < 1e-3)
    this.expectElbowPose(t, s, elbow.step, romAbs)
    expect(s.posed, "posed after a step").toBe(true)
    expect(s.dockResetPoseVisible, "dock Reset Pose shown while posed").toBe(true)
    // The elbow sits between two segments: the forearm batch moves whole, nothing is unbatched.
    expect(s.articulation.unbatchedSegments, "boundary pivot keeps every segment batched").toEqual({male: [], female: []})
    expect(s.activeDrawBatches, "draw calls unchanged by a boundary pivot").toEqual(restBatchesUnit)
    const moved30 = this.expectHierarchy(t, rest, "after +30°")
    t.log("STEP_+1", {...t.summary(s), elbowDeg: t.pivotDeg(s, PIVOT_ELBOW_L), moved: moved30, label: s.motion.label})

    await t.press("Btn_MotionStepForward")
    s = await t.waitForIdleMotion("step +2", (x) => Math.abs(x.motion.value - 2 * elbow.step) < 1e-3)
    this.expectElbowPose(t, s, 2 * elbow.step, romAbs)
    await t.press("Btn_MotionStepBack")
    s = await t.waitForIdleMotion("step -1", (x) => Math.abs(x.motion.value - elbow.step) < 1e-3)
    this.expectElbowPose(t, s, elbow.step, romAbs)
    t.log("STEP_BACK", {value: s.motion.value, elbowDeg: t.pivotDeg(s, PIVOT_ELBOW_L)})

    // ---- #10 Play / Pause: sampled within range, both skeletons in sync ------------
    await t.press("Btn_MotionPlayPause")
    s = await t.waitFor("playing", (x) => x.motion.playback === "playing")
    let vMin = Number.POSITIVE_INFINITY
    let vMax = Number.NEGATIVE_INFINITY
    let maxSyncDiff = 0
    let maxAngle = 0
    let samples = 0
    const t0 = getTime()
    while ((getTime() - t0) * 1000 < PLAY_SAMPLE_MS) {
      const x = t.snap()
      const a = t.pivotDeg(x, PIVOT_ELBOW_L)
      vMin = Math.min(vMin, x.motion.value)
      vMax = Math.max(vMax, x.motion.value)
      maxSyncDiff = Math.max(maxSyncDiff, x.maxSexAngleDiffDeg)
      maxAngle = Math.max(maxAngle, a.male, a.female)
      expect(x.motion.value, "playing value within [min, max]").toBeWithinRange(elbow.min, elbow.max)
      samples++
      await sleep(50)
    }
    expect(samples, "play samples").toBeGreaterThan(10)
    expect(vMax - vMin, "playback actually moved the joint (deg)").toBeGreaterThan(30)
    expect(maxAngle, "pivot angle within the reference ROM (deg)").toBeWithinRange(0, romAbs + ANGLE_TOL_DEG)
    expect(maxSyncDiff, "male = female during playback (deg)").toBeWithinRange(0, SYNC_TOL_DEG)
    await t.press("Btn_MotionPlayPause")
    s = await t.waitFor("paused", (x) => x.motion.playback === "paused")
    const pausedValue = s.motion.value
    await sleep(300)
    s = t.snap()
    expect(Math.abs(s.motion.value - pausedValue), "Pause keeps the angle").toBeLessThan(1e-3)
    this.expectElbowPose(t, s, s.motion.value, romAbs)
    t.log("PLAY", {samples, vMin: round(vMin), vMax: round(vMax), maxAngle: round(maxAngle), maxSyncDiff, paused: round(s.motion.value)})

    // ---- #15 Male only: the hidden female follows identically -----------------------
    await t.press("Btn_Male")
    s = await t.waitFor("male mode", (x) => x.mode === "male")
    expect(s.activeRoots, "female hidden").toEqual([MALE_ROOT])
    expect(s.selectedGroupId, "selection kept across modes").toBe(ULNA_L)
    expect(s.visibleCardCount, "card on the visible male").toBe(1)
    const before = s.motion.value
    // Step toward the side with room left; the hidden female must follow the same value.
    const dir: 1 | -1 = before + elbow.step <= elbow.max ? 1 : -1
    const target = stepTarget(before, dir, elbow.step, elbow.min, elbow.max)
    await t.press(dir > 0 ? "Btn_MotionStepForward" : "Btn_MotionStepBack")
    s = await t.waitForIdleMotion("step in Male mode", (x) => Math.abs(x.motion.value - target) < 1e-3)
    this.expectElbowPose(t, s, target, romAbs)
    const maleOnly = t.pivotDeg(s, PIVOT_ELBOW_L)
    t.log("MALE_ONLY", {value: s.motion.value, elbowDeg: maleOnly, maxSexAngleDiffDeg: s.maxSexAngleDiffDeg})

    await t.press("Btn_SideBySide")
    s = await t.waitFor("side-by-side", (x) => x.mode === "side_by_side")
    expect(s.activeRoots).toEqual([MALE_ROOT, FEMALE_ROOT])
    this.expectElbowPose(t, s, s.motion.value, romAbs)
    expect(t.pivotDeg(s, PIVOT_ELBOW_L).female, "female kept the pose made while hidden").toBeCloseTo(maleOnly.male, 2)

    // ---- #13 Reset Pose from the dock -----------------------------------------------
    let r = await this.resetPose(t, "Btn_ResetPose", ULNA_L, restBatchesUnit, rest)
    t.log("RESET_POSE_DOCK", r)

    // ---- Forearm set: Btn_Motion_* switching ----------------------------------------
    await t.press("Btn_SelectSet")
    s = await t.waitFor("forearm set selected", (x) => x.selectedGroupId === FOREARM_SET_L && x.visibleCardCount === 1)
    const setMoves = AnatomyCatalogService.getMovementIdsFor(FOREARM_SET_L)
    expect(setMoves, "forearm set movements").toEqual([PRONATION_L, ELBOW_FLEX_L])
    expect(s.motion.movementId, "set opens on its first movement").toBe(PRONATION_L)
    expect(s.card.motionButtons.length, "Btn_Motion_0..1 shown").toBe(2)
    expect(s.highlightedNodes.length, "radius + ulna on both skeletons").toBe(4)
    this.expectRest(t, s, "forearm set at rest")
    const restBatchesSet = {...s.activeDrawBatches}

    await t.press("Btn_Motion_1")
    s = await t.waitFor("switch to elbow flexion", (x) => x.motion.movementId === ELBOW_FLEX_L)
    await t.press("Btn_Motion_0")
    s = await t.waitFor("switch to pronation", (x) => x.motion.movementId === PRONATION_L)
    expect(s.motion.min).toBe(pronation.min)
    expect(s.motion.max).toBe(pronation.max)
    await t.press("Btn_MotionStepForward")
    s = await t.waitForIdleMotion("pronation step", (x) => Math.abs(x.motion.value - pronation.step) < 1e-3)
    const pron = t.pivotDeg(s, PIVOT_FOREARM_L)
    expect(pron.male, "forearm pivot turned").toBeWithinRange(pronation.step - ANGLE_TOL_DEG, pronation.step + ANGLE_TOL_DEG)
    expect(Math.abs(pron.male - pron.female), "pronation male = female").toBeWithinRange(0, SYNC_TOL_DEG)
    // Pronation turns the radius against the ulna INSIDE the forearm segment: drawn per unit while posed.
    expect(s.articulation.unbatchedSegments.male.length, "inner pivot unbatches its segment (male)").toBeGreaterThan(0)
    expect(s.articulation.unbatchedSegments.female.length, "inner pivot unbatches its segment (female)").toBeGreaterThan(0)
    // (No draw-count delta here: the selected set's units are already drawn per unit for the highlight.)
    const posedBatches = {...s.activeDrawBatches}
    const unbatched = {male: s.articulation.unbatchedSegments.male.slice(), female: s.articulation.unbatchedSegments.female.slice()}
    await t.press("Btn_Motion_1")
    s = await t.waitFor("back to elbow flexion", (x) => x.motion.movementId === ELBOW_FLEX_L)
    expect(s.articulation.values[PRONATION_L], "pronation kept when switching movement").toBeCloseTo(pronation.step, 2)
    await t.press("Btn_MotionStepForward")
    s = await t.waitForIdleMotion("elbow step on the set", (x) => Math.abs(x.motion.value - elbow.step) < 1e-3)
    this.expectElbowPose(t, s, elbow.step, romAbs)
    expect(s.maxSexAngleDiffDeg, "two joints posed, still in sync").toBeWithinRange(0, SYNC_TOL_DEG)
    t.log("SET_POSED", {...t.summary(s), values: s.articulation.values, pivots: s.pivotAnglesDeg, unbatched, posedBatches})

    // ---- #13 Reset Pose from the card -----------------------------------------------
    r = await this.resetPose(t, "Btn_CardResetPose", FOREARM_SET_L, restBatchesSet, rest)
    t.log("RESET_POSE_CARD", r)
    // Exercise the same dynamic UIKit controls as a learner.
    await t.press("StudyButton0")
    await t.waitFor("guide: upper arm", x => x.selectedGroupId === "grp_arm_humerus_L")
    await t.press("StudyButton0")
    await t.waitFor("guide: radius", x => x.selectedGroupId === "grp_arm_radius_L")
    await t.press("StudyButton0")
    s = await t.waitFor("guided flexion", x => x.selectedGroupId === ULNA_L &&
      x.motion.playback === "playing" && x.motion.movementId === ELBOW_FLEX_L && x.motion.value > 10)
    expect(s.maxSexAngleDiffDeg, "guided sync").toBeWithinRange(0, SYNC_TOL_DEG)
    await t.press("StudyButton0")
    await t.waitFor("quiz hides answer", x => !x.selectedGroupId && x.motion.playback !== "playing")
    if (t.snap().studyText.includes("¿")) await t.press("StudyButton2")
    await t.press("StudyButton4")
    await t.waitFor("wrong answer in English", x => x.studyText.includes("Retry") && x.studyText.includes("1/4"))
    await t.press("StudyButton2")
    await t.waitFor("same attempt in Spanish", x => x.studyText.includes("Reintenta") && x.studyText.includes("1/4"))
    for (const answer of [3, 4, 5, 5]) await t.press("StudyButton" + answer)
    await t.waitFor("score after retry", x => x.studyText.includes("4/4") && x.studyText.includes("Al primer intento 3/4"))
    await t.press("StudyButton0")
    await t.waitFor("fresh quiz", x => x.studyText.includes("1/4") && !x.studyText.includes("Reintenta"))
    await t.press("StudyButton2")
    await t.press("StudyButton1")
    await t.press("Btn_ResetPose")
    await t.waitFor("free exploration at rest", x => !x.posed && !x.activeRegionId)
    await t.press("StudyButton3")
    await t.waitFor("session progress", x => x.studyText.includes("1/3"))
    await t.press("StudyButton0")
    await t.waitFor("identify left humerus", x => x.studyText.includes("1/6"))
    await t.pinchGroup(ULNA_L, "male")
    await t.waitFor("wrong bone keeps target", x => x.studyText.includes("Picked") && x.studyText.includes("1/6"))
    await t.pinchGroup("grp_arm_humerus_L", "female")
    await t.waitFor("correct on other model", x => x.studyText.includes("2/6") && x.visibleCardCount === 0)
    await t.pinchGroup("grp_arm_humerus_L", "female")
    await t.waitFor("repeated humerus misses radius", x => x.studyText.includes("2/6") && x.studyText.includes("Picked Humerus"))
    await t.press("StudyButton1")
    t.log("RESULT", t.summary())
  }

  // ---- Helpers ------------------------------------------------------------------------

  private readAnchors(t: AnatomyLabTestDriver): RestAnchors {
    return {
      descendant: {male: t.anchor(DESCENDANT, "male"), female: t.anchor(DESCENDANT, "female")},
      unrelated: {male: t.anchor(UNRELATED, "male"), female: t.anchor(UNRELATED, "female")}
    }
  }

  private expectRest(t: AnatomyLabTestDriver, s: TestSnapshot, from: string): void {
    expect(s.posed, `${from}: not posed`).toBe(false)
    expect(s.maxJointErrorDeg, `${from}: rest pose (deg)`).toBeWithinRange(0, REST_TOL_DEG)
    expect(Object.keys(s.pivotAnglesDeg).length, `${from}: no pivot away from rest`).toBe(0)
    expect(s.articulation.unbatchedSegments, `${from}: everything batched`).toEqual({male: [], female: []})
    expect(s.dockResetPoseVisible, `${from}: dock Reset Pose hidden`).toBe(false)
  }

  /** Elbow pivot = movement value on both skeletons, within ROM, in sync. */
  private expectElbowPose(t: AnatomyLabTestDriver, s: TestSnapshot, value: number, romAbs: number): void {
    const a = t.pivotDeg(s, PIVOT_ELBOW_L)
    expect(s.motion.value, "value within [min, max]").toBeWithinRange(s.motion.min, s.motion.max)
    expect(a.male, "male elbow angle = value (deg)").toBeWithinRange(Math.abs(value) - ANGLE_TOL_DEG, Math.abs(value) + ANGLE_TOL_DEG)
    expect(a.male, "male elbow within ROM").toBeWithinRange(0, romAbs + ANGLE_TOL_DEG)
    expect(Math.abs(a.male - a.female), "elbow male = female (deg)").toBeWithinRange(0, SYNC_TOL_DEG)
    expect(s.maxSexAngleDiffDeg, "all pivots male = female (deg)").toBeWithinRange(0, SYNC_TOL_DEG)
  }

  /** Descendant moved in world space on both skeletons; the unrelated bone did not. */
  private expectHierarchy(t: AnatomyLabTestDriver, rest: RestAnchors, from: string): Record<string, number> {
    const out: Record<string, number> = {}
    for (const sex of SEXES) {
      const d = distCm(t.anchor(DESCENDANT, sex), rest.descendant[sex])
      const u = distCm(t.anchor(UNRELATED, sex), rest.unrelated[sex])
      expect(d, `${from}: ${DESCENDANT} moved on ${sex} (cm)`).toBeGreaterThan(MIN_DESCENDANT_MOVE_CM)
      expect(u, `${from}: ${UNRELATED} static on ${sex} (cm)`).toBeWithinRange(0, STATIC_TOL_CM)
      out[`${sex}DescendantCm`] = round(d, 2)
      out[`${sex}UnrelatedCm`] = round(u, 4)
    }
    return out
  }

  /** Presses a Reset Pose button and checks the smooth return to the exact rest pose. */
  private async resetPose(
    t: AnatomyLabTestDriver,
    button: string,
    selection: string,
    restBatches: {male: number; female: number},
    rest: RestAnchors
  ): Promise<Record<string, unknown>> {
    const s0 = t.snap()
    expect(s0.posed, `${button}: posed before reset`).toBe(true)
    const startErr = s0.maxJointErrorDeg
    expect(startErr, `${button}: something to reset (deg)`).toBeGreaterThan(1)
    const btn = findSceneObjectByName(button)
    expect(!!btn && btn.isEnabledInHierarchy, `${button} shown while posed`).toBe(true)
    // Sample every frame from BEFORE the press: the 0.4 s ease can finish while the simulated pinch
    // is still releasing, so a sampler started after press() would miss it.
    let intermediate = 0
    let maxSync = 0
    let sampling = true
    let easeStart = -1
    let easeEnd = -1
    const sample = (x: TestSnapshot) => {
      maxSync = Math.max(maxSync, x.maxSexAngleDiffDeg)
      if (x.maxJointErrorDeg > REST_TOL_DEG && x.maxJointErrorDeg < startErr - 1e-3) intermediate++
      if (easeStart < 0 && x.articulation.activity === "resetting") easeStart = getTime()
      if (easeStart >= 0 && easeEnd < 0 && x.articulation.activity !== "resetting") easeEnd = getTime()
    }
    const sampler = (async () => {
      while (sampling) {
        sample(t.snap())
        await nextFrame()
      }
    })()
    const t0 = getTime()
    await t.press(button)
    try {
      for (;;) {
        const x = t.snap()
        sample(x)
        if (!x.posed && x.articulation.activity === "idle" && x.maxJointErrorDeg <= REST_TOL_DEG) break
        if ((getTime() - t0) * 1000 > RESET_TIMEOUT_MS) throw new Error(`${button}: not at rest after ${RESET_TIMEOUT_MS} ms; ${JSON.stringify(t.summary(x))}`)
        await nextFrame()
      }
    } finally {
      sampling = false
      await sampler
    }
    const elapsedMs = (getTime() - t0) * 1000
    const s = t.snap()
    expect(intermediate, `${button}: smooth ease (intermediate frames)`).toBeGreaterThan(0)
    expect(maxSync, `${button}: in sync while easing (deg)`).toBeWithinRange(0, SYNC_TOL_DEG)
    this.expectRest(t, s, `after ${button}`)
    expect(s.poseResetSeq, `${button}: poseResetSeq +1`).toBe(s0.poseResetSeq + 1)
    expect(s.selectedGroupId, `${button}: selection kept`).toBe(selection)
    expect(s.visibleCardCount, `${button}: card kept`).toBe(1)
    expect(s.motion.playback, `${button}: playback idle`).toBe("idle")
    expect(s.articulation.values, `${button}: all movement values 0`).toEqual({})
    expect(s.activeDrawBatches, `${button}: re-batched to the rest draw calls`).toEqual(restBatches)
    const cardBtn = findSceneObjectByName("Btn_CardResetPose")
    expect(!!cardBtn && cardBtn.isEnabledInHierarchy, "card Reset Pose hidden at rest").toBe(false)
    const residual: Record<string, number> = {}
    for (const sex of SEXES) {
      const d = distCm(t.anchor(DESCENDANT, sex), rest.descendant[sex])
      expect(d, `${button}: ${DESCENDANT} back at rest on ${sex} (cm)`).toBeWithinRange(0, STATIC_TOL_CM)
      residual[sex] = round(d, 4)
    }
    return {
      startErrDeg: round(startErr, 2),
      residualDeg: round(s.maxJointErrorDeg, 5),
      residualOffsetCm: round(s.maxJointOffsetCm, 5),
      descendantResidualCm: residual,
      intermediateFrames: intermediate,
      easeMs: easeStart >= 0 && easeEnd >= 0 ? Math.round((easeEnd - easeStart) * 1000) : null,
      pressToRestMs: Math.round(elapsedMs),
      activeDrawBatches: s.activeDrawBatches,
      poseResetSeq: s.poseResetSeq
    }
  }
}
