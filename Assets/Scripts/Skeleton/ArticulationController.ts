import {ExperienceStateMachine, StateChange} from "../App/ExperienceStateMachine"
import {ExperienceContext} from "../App/ExperienceTypes"
import {AnatomyCatalogService} from "../Data/AnatomyCatalogService"
import {MovementRecord, SexKey} from "../Data/AnatomyCatalogTypes"
import {
  advanceCycle,
  clampToRange,
  cyclePhaseFor,
  cycleValue,
  effectiveValues,
  evaluatePose,
  hasHoldCompanions,
  HOLD_BLEND_SEC,
  PivotPose,
  Quat,
  quatAngleBetweenDeg,
  quatConj,
  quatMul,
  quatRotate,
  RESET_POSE_SEC,
  smoothstep,
  STEP_SEC,
  stepTarget,
  transitionValue
} from "./PoseMath"
import {RegionAndSelectionController} from "./RegionAndSelectionController"

const SEXES: SexKey[] = ["male", "female"]

/** One `pivot_*` node on one skeleton with its saved rest transform. */
interface PivotSlot {
  name: string
  obj: SceneObject
  transform: Transform
  restRot: quat
  restPos: vec3
  /** Parent frame orientation relative to the skeleton wrapper root, at rest (P in the docs below). */
  parentInRoot: Quat
  /** cm in the root frame -> local units of the pivot's parent (the GLB import adds a x100 node). */
  cmToLocal: number
  /** True when the last write left this pivot away from rest. */
  posed: boolean
}

interface SkeletonPivots {
  sex: SexKey
  pivots: Map<string, PivotSlot>
  /** segmentId -> pivots inside it (from the batcher). */
  segmentInner: Map<string, string[]>
  unbatched: string[]
}

type Activity = "idle" | "playing" | "stepping" | "resetting"

interface StepAnim {
  movementId: string
  from: number
  to: number
  t: number
}

interface ResetAnim {
  fromValues: Map<string, number>
  fromBlend: Map<string, number>
  t: number
}

/**
 * Biomechanical joint articulation (docs/architecture.md §8.5–§8.7, §8.11, milestone B4).
 *
 * - Indexes the 137 `pivot_*` nodes on BOTH skeletons at start and saves their exact rest local
 *   transforms. Only pivot local rotations/positions are written: every descendant bone, collider and
 *   card anchor follows hierarchically.
 * - One pose: `Map<movementId, value>` shared by both skeletons (§8.7 rule 6). Each frame the pose is
 *   computed once (PoseMath) and written to both roots — including the hidden one in Male/Female mode,
 *   so Side-by-Side is always in sync. Female translations use the catalog translation scale.
 * - Play cycles 0 -> max -> min -> 0 eased at the extremes at `defaultSpeed`; Step moves `step` in
 *   0.25 s and stops at the limit; Reset Pose eases to rest in 0.4 s and then writes the saved rest
 *   transforms exactly. RESET / MOVE return to rest immediately.
 * - `hold` companions (§8.7 rule 5) fade in for 0.4 s before the main movement starts and fade out
 *   with Reset Pose.
 * - Draw batching (§8.11): segments with a moved pivot INSIDE them are handed back to per-unit
 *   drawing while posed and re-batched when the pose is back at exact rest.
 * - Writes nothing when nothing changed.
 *
 * Reacts to the state machine; it never issues commands.
 */
@component
export class ArticulationController extends BaseScriptComponent {
  @input
  @hint("Print pose diagnostics on play/step/reset")
  verbose: boolean = true

  private stateMachine: ExperienceStateMachine | null = null
  private selection: RegionAndSelectionController | null = null
  private unsubscribe: (() => void) | null = null
  private ready = false

  private readonly movements: MovementRecord[] = AnatomyCatalogService.getMovements()
  private readonly byId = new Map<string, MovementRecord>()
  private skeletons: {male: SkeletonPivots | null; female: SkeletonPivots | null} = {male: null, female: null}
  private translationScale = {male: 1, female: 1}

  /** Own value per movement (non-zero only). */
  private values = new Map<string, number>()
  /** Blend of each driver's `hold` companions, [0, 1]. */
  private holdBlend = new Map<string, number>()

  private activeMovementId: string | null = null
  private playing = false
  private phase = 0
  private step: StepAnim | null = null
  private reset: ResetAnim | null = null
  private dirty = false
  /** Pivots moved since the last exact rest (keep their segments unbatched). */
  private touched = new Set<string>()
  private lastSeen = {stepSeq: 0, poseResetSeq: 0}
  private lastPose: Map<string, PivotPose> = new Map()
  /** Diagnostic to print after this frame's write (measurements read the scene). */
  private pendingLog: string | null = null

  onAwake(): void {
    for (const m of this.movements) this.byId.set(m.movementId, m)
    this.createEvent("UpdateEvent").bind(() => this.onUpdate())
    this.createEvent("OnDestroyEvent").bind(() => this.unsubscribe?.())
  }

  /**
   * Called once by AppBootstrap after the selection controller indexed both skeletons and built its
   * batchers, while both skeletons are still at rest.
   */
  init(stateMachine: ExperienceStateMachine, selection: RegionAndSelectionController): void {
    this.stateMachine = stateMachine
    this.selection = selection
    this.translationScale = {
      male: AnatomyCatalogService.getTranslationScale("male"),
      female: AnatomyCatalogService.getTranslationScale("female")
    }
    for (const sex of SEXES) this.skeletons[sex] = this.indexPivots(sex)
    this.ready = !!this.skeletons.male && !!this.skeletons.female
    stateMachine.setMovementLookup((id) => AnatomyCatalogService.getMovementIdsFor(id))
    const ctx = stateMachine.getContext()
    this.lastSeen = {stepSeq: ctx.motion.stepSeq, poseResetSeq: ctx.poseResetSeq}
    this.activeMovementId = ctx.motion.movementId
    this.unsubscribe?.()
    this.unsubscribe = stateMachine.onChange((c) => this.onStateChange(c))
    const m = this.skeletons.male?.pivots.size ?? 0
    const f = this.skeletons.female?.pivots.size ?? 0
    const total = AnatomyCatalogService.getPivotCount()
    print(
      `[Articulation] indexed pivots male=${m}/${total} female=${f}/${total}; ` +
        `${this.movements.length} movements; translationScale female=${this.translationScale.female}; ` +
        `segments with inner pivots male=${this.countInner(this.skeletons.male)} female=${this.countInner(this.skeletons.female)}`
    )
  }

  // ---- Queries (presenter, SkeletonManager, LEAF snapshot) ---------------------------

  isReady(): boolean {
    return this.ready
  }

  /** True when every pivot of both skeletons holds its exact saved rest transform. */
  isAtRest(): boolean {
    return this.values.size === 0 && this.holdBlend.size === 0 && !this.reset && this.touched.size === 0
  }

  getActiveMovementId(): string | null {
    return this.activeMovementId
  }

  /** Own value of a movement relative to rest (0 when untouched). */
  getValue(movementId: string): number {
    return this.values.get(movementId) ?? 0
  }

  /** Value after companions, clamped (what the joints actually show). */
  getEffectiveValue(movementId: string): number {
    return effectiveValues(this.movements, this.byId, {values: this.values, holdBlend: this.holdBlend}).get(movementId) ?? 0
  }

  getValues(): Record<string, number> {
    const out: Record<string, number> = {}
    this.values.forEach((v, k) => (out[k] = Math.round(v * 1000) / 1000))
    return out
  }

  getActivity(): Activity | "blending" {
    if (this.reset) return "resetting"
    if (this.step) return this.isBlending(this.step.movementId) ? "blending" : "stepping"
    if (this.playing) return this.activeMovementId && this.isBlending(this.activeMovementId) ? "blending" : "playing"
    return "idle"
  }

  getIndexedPivotCount(): {male: number; female: number} {
    return {male: this.skeletons.male?.pivots.size ?? 0, female: this.skeletons.female?.pivots.size ?? 0}
  }

  getUnbatchedSegments(): {male: string[]; female: string[]} {
    return {male: (this.skeletons.male?.unbatched ?? []).slice(), female: (this.skeletons.female?.unbatched ?? []).slice()}
  }

  /**
   * LIVE measurement from the scene (not from the computed pose): rotation of each pivot away from
   * its saved rest rotation, per skeleton. Pivots at rest on both skeletons are omitted.
   */
  measurePivots(): {
    anglesDeg: Record<string, {male: number; female: number}>
    maxErrorDeg: number
    maxOffsetCm: number
    maxSexDiffDeg: number
  } {
    const angles: Record<string, {male: number; female: number}> = {}
    let maxErr = 0
    let maxOff = 0
    let maxDiff = 0
    const male = this.skeletons.male
    const female = this.skeletons.female
    if (!male || !female) return {anglesDeg: angles, maxErrorDeg: 0, maxOffsetCm: 0, maxSexDiffDeg: 0}
    const measure = (slot: PivotSlot | undefined): {deg: number; cm: number} => {
      if (!slot) return {deg: 0, cm: 0}
      const r = slot.transform.getLocalRotation()
      const deg = quatAngleBetweenDeg([r.w, r.x, r.y, r.z], [slot.restRot.w, slot.restRot.x, slot.restRot.y, slot.restRot.z])
      const p = slot.transform.getLocalPosition()
      const cm = p.distance(slot.restPos) / (slot.cmToLocal || 1)
      return {deg, cm}
    }
    male.pivots.forEach((mSlot, name) => {
      const a = measure(mSlot)
      const b = measure(female.pivots.get(name))
      maxErr = Math.max(maxErr, a.deg, b.deg)
      maxOff = Math.max(maxOff, a.cm, b.cm)
      maxDiff = Math.max(maxDiff, Math.abs(a.deg - b.deg))
      if (a.deg > 1e-3 || b.deg > 1e-3) {
        angles[name] = {male: Math.round(a.deg * 1000) / 1000, female: Math.round(b.deg * 1000) / 1000}
      }
    })
    return {anglesDeg: angles, maxErrorDeg: maxErr, maxOffsetCm: maxOff, maxSexDiffDeg: maxDiff}
  }

  // ---- State --------------------------------------------------------------------------

  private onStateChange(change: StateChange): void {
    if (!this.ready) return
    const ctx = change.context
    const cmd = change.command.type

    // Pose resets first: a RESET / MOVE also clears playback.
    if (ctx.poseResetSeq !== this.lastSeen.poseResetSeq) {
      this.lastSeen.poseResetSeq = ctx.poseResetSeq
      if (cmd === "RESET_POSE") this.startReset()
      else this.restNow(cmd)
    }

    this.activeMovementId = ctx.motion.movementId
    const wasPlaying = this.playing
    this.playing = ctx.motion.playback === "playing" && !!this.activeMovementId
    if (this.playing) {
      this.cancelReset()
      if (!wasPlaying || change.previousContext.motion.movementId !== ctx.motion.movementId) this.startPlay()
    }

    if (ctx.motion.stepSeq !== this.lastSeen.stepSeq) {
      this.lastSeen.stepSeq = ctx.motion.stepSeq
      if (cmd === "STEP_MOTION" && this.activeMovementId) this.startStep(this.activeMovementId, ctx.motion.stepDir)
    }

    // A changed movement or selection stops a step in flight at its current value.
    if (this.step && this.step.movementId !== this.activeMovementId) this.step = null
    if (!this.playing && wasPlaying && this.verbose) this.logPose("pause")
    this.applyBatching(ctx)
  }

  private rate = 1
  private span = 1

  setPlayback(rate: number, span: number): void {
    this.rate = rate
    this.span = span
    if (this.playing) this.startPlay()
  }

  // Narrow around rest. Include the current pose on the first leg to avoid a jump.
  private low = 0
  private high = 0

  private startPlay(): void {
    const id = this.activeMovementId
    const m = id ? this.byId.get(id) : null
    if (!m) return
    this.step = null
    const v = this.getValue(m.movementId)
    this.low = Math.min(v, m.min * this.span)
    this.high = Math.max(v, m.max * this.span)
    this.phase = cyclePhaseFor(v, this.low, this.high, v < this.high)
    if (this.verbose) print(`[Articulation] play ${m.movementId} from ${v.toFixed(2)} (${m.min}..${m.max} ${m.unit}, ${m.defaultSpeed}/s)`)
  }

  private startStep(movementId: string, dir: 1 | -1): void {
    const m = this.byId.get(movementId)
    if (!m) return
    this.cancelReset()
    // A repeated step continues from where the previous one is heading.
    const from = this.step && this.step.movementId === movementId ? this.step.to : this.getValue(movementId)
    const current = this.getValue(movementId)
    const to = stepTarget(from, dir, m.step, m.min, m.max)
    this.step = {movementId, from: current, to, t: 0}
    if (this.verbose) print(`[Articulation] step ${movementId} ${dir > 0 ? "+" : "-"}${m.step}: ${current.toFixed(2)} -> ${to.toFixed(2)}`)
  }

  private startReset(): void {
    this.playing = false
    this.step = null
    if (this.values.size === 0 && this.holdBlend.size === 0) {
      this.finishReset("reset pose (already at rest)")
      return
    }
    this.reset = {fromValues: new Map(this.values), fromBlend: new Map(this.holdBlend), t: 0}
    if (this.verbose) print(`[Articulation] reset pose: easing ${this.values.size} movement(s) to rest in ${RESET_POSE_SEC}s`)
  }

  private cancelReset(): void {
    this.reset = null
  }

  /** RESET / MOVE: rest pose immediately. */
  private restNow(reason: string): void {
    this.playing = false
    this.step = null
    this.reset = null
    this.finishReset(`immediate rest (${reason})`)
  }

  /** Writes the saved rest transforms exactly (no accumulated error) and re-batches. */
  private finishReset(reason: string): void {
    this.values.clear()
    this.holdBlend.clear()
    this.reset = null
    this.lastPose = new Map()
    for (const sex of SEXES) {
      const s = this.skeletons[sex]
      if (!s) continue
      s.pivots.forEach((slot) => {
        slot.transform.setLocalRotation(slot.restRot)
        slot.transform.setLocalPosition(slot.restPos)
        slot.posed = false
      })
    }
    this.touched.clear()
    this.dirty = false
    this.applyBatching(this.stateMachine?.getContext() ?? null)
    if (this.verbose) {
      const m = this.measurePivots()
      print(`[Articulation] ${reason}: maxJointErrorDeg=${m.maxErrorDeg.toFixed(4)} maxOffsetCm=${m.maxOffsetCm.toFixed(4)}`)
    }
  }

  // ---- Per frame ---------------------------------------------------------------------

  private onUpdate(): void {
    if (!this.ready) return
    const dt = Math.min(getDeltaTime(), 0.1)
    if (this.reset) this.updateReset(dt)
    else {
      if (this.step) this.updateStep(dt)
      if (this.playing && !this.step) this.updatePlay(dt)
    }
    if (this.dirty) {
      this.dirty = false
      this.writePose()
    }
    if (this.pendingLog) {
      this.logPose(this.pendingLog)
      this.pendingLog = null
    }
  }

  private isBlending(movementId: string): boolean {
    const m = this.byId.get(movementId)
    return !!m && hasHoldCompanions(m) && (this.holdBlend.get(movementId) ?? 0) < 1
  }

  /** Fades in `hold` companions before the main movement moves. Returns true while still blending. */
  private blendIn(movementId: string, dt: number): boolean {
    if (!this.isBlending(movementId)) return false
    const b = Math.min(1, (this.holdBlend.get(movementId) ?? 0) + dt / HOLD_BLEND_SEC)
    this.holdBlend.set(movementId, b)
    this.dirty = true
    return b < 1
  }

  private updatePlay(dt: number): void {
    const id = this.activeMovementId
    const m = id ? this.byId.get(id) : null
    if (!m) return
    if (this.blendIn(m.movementId, dt)) return
    const low = m.min * this.span
    const high = m.max * this.span
    const v = this.getValue(m.movementId)
    if (v >= low && v <= high && (this.low !== low || this.high !== high)) {
      this.phase = cyclePhaseFor(v, low, high, this.phase < 1)
      this.low = low
      this.high = high
    }
    this.phase = advanceCycle(this.phase, dt, m.defaultSpeed * this.rate, this.low, this.high)
    this.setValue(m, cycleValue(this.phase, this.low, this.high))
  }

  private updateStep(dt: number): void {
    const s = this.step as StepAnim
    const m = this.byId.get(s.movementId)
    if (!m) {
      this.step = null
      return
    }
    if (this.blendIn(s.movementId, dt)) return
    s.t += dt
    this.setValue(m, transitionValue(s.from, s.to, s.t, STEP_SEC))
    if (s.t >= STEP_SEC) {
      this.setValue(m, s.to)
      this.step = null
      if (this.verbose) this.pendingLog = "step done"
    }
  }

  private updateReset(dt: number): void {
    const r = this.reset as ResetAnim
    r.t += dt
    if (r.t >= RESET_POSE_SEC) {
      this.finishReset("reset pose done")
      return
    }
    const k = 1 - smoothstep(r.t / RESET_POSE_SEC)
    r.fromValues.forEach((v, id) => this.values.set(id, v * k))
    r.fromBlend.forEach((b, id) => this.holdBlend.set(id, b * k))
    this.dirty = true
  }

  private setValue(m: MovementRecord, v: number): void {
    const value = clampToRange(v, m)
    const prev = this.values.get(m.movementId) ?? 0
    if (Math.abs(prev - value) < 1e-6) return
    if (value === 0) this.values.delete(m.movementId)
    else this.values.set(m.movementId, value)
    this.dirty = true
  }

  /** Computes the pose once per sex-scale and writes it to both skeletons. */
  private writePose(): void {
    const input = {values: this.values, holdBlend: this.holdBlend}
    let newlyTouched = false
    for (const sex of SEXES) {
      const s = this.skeletons[sex]
      if (!s) continue
      // Rotations are identical for both sexes; only translations scale (§8.7 rule 4).
      const pose = evaluatePose(this.movements, this.byId, input, this.translationScale[sex])
      if (sex === "male") this.lastPose = pose
      s.pivots.forEach((slot, name) => {
        const p = pose.get(name)
        if (!p) {
          if (slot.posed) {
            slot.transform.setLocalRotation(slot.restRot)
            slot.transform.setLocalPosition(slot.restPos)
            slot.posed = false
          }
          return
        }
        this.writeSlot(slot, p)
        slot.posed = true
        if (!this.touched.has(name)) {
          this.touched.add(name)
          newlyTouched = true
        }
      })
    }
    if (newlyTouched) this.applyBatching(this.stateMachine?.getContext() ?? null)
  }

  /**
   * Local rotation L' = (P⁻¹ · Q · P) · L_rest, where Q is the pose rotation expressed in the root's
   * rest frame and P is the parent's orientation in that frame: the rotation happens about the pivot
   * centre, around an axis fixed to the proximal (parent) bone. Translation likewise in parent space.
   */
  private writeSlot(slot: PivotSlot, p: PivotPose): void {
    const P = slot.parentInRoot
    const qLocal = quatMul(quatMul(quatConj(P), p.q), P)
    const rr = slot.restRot
    const out = quatMul(qLocal, [rr.w, rr.x, rr.y, rr.z])
    slot.transform.setLocalRotation(new quat(out[0], out[1], out[2], out[3]))
    if (p.t[0] !== 0 || p.t[1] !== 0 || p.t[2] !== 0) {
      const tl = quatRotate(quatConj(P), p.t)
      const k = slot.cmToLocal
      slot.transform.setLocalPosition(slot.restPos.add(new vec3(tl[0] * k, tl[1] * k, tl[2] * k)))
    } else {
      slot.transform.setLocalPosition(slot.restPos)
    }
  }

  // ---- Batching (§8.11) ----------------------------------------------------------------

  /** Segments with a touched inner pivot draw per unit; every other segment stays batched. */
  private applyBatching(_ctx: Readonly<ExperienceContext> | null): void {
    if (!this.selection) return
    for (const sex of SEXES) {
      const s = this.skeletons[sex]
      if (!s) continue
      const want: string[] = []
      s.segmentInner.forEach((inner, seg) => {
        for (const p of inner) {
          if (this.touched.has(p)) {
            want.push(seg)
            break
          }
        }
      })
      want.sort()
      if (want.join(",") === s.unbatched.join(",")) continue
      s.unbatched = want
      this.selection.setUnbatchedSegments(sex, want)
      if (this.verbose) print(`[Articulation] ${sex}: segments drawn per unit while posed: [${want.join(", ")}]`)
    }
  }

  // ---- Index -------------------------------------------------------------------------

  private indexPivots(sex: SexKey): SkeletonPivots | null {
    const sel = this.selection
    if (!sel) return null
    const root = sel.getSkeletonRoot(sex)
    if (!root) return null
    const rootT = root.getTransform()
    const rootRotInv = rootT.getWorldRotation().invert()
    const rootScale = rootT.getWorldScale().x || 1
    const pivots = new Map<string, PivotSlot>()
    const missing: string[] = []
    let rotatedFrames = 0
    for (const name of AnatomyCatalogService.getPivotNodes()) {
      const obj = sel.getPivotNode(name, sex)
      if (!obj) {
        missing.push(name)
        continue
      }
      const t = obj.getTransform()
      const parent = obj.getParent()
      const parentT = parent ? parent.getTransform() : rootT
      const pr = rootRotInv.multiply(parentT.getWorldRotation())
      const parentInRoot: Quat = [pr.w, pr.x, pr.y, pr.z]
      if (quatAngleBetweenDeg(parentInRoot, [1, 0, 0, 0]) > 0.01) rotatedFrames++
      const parentScale = parentT.getWorldScale().x || 1
      pivots.set(name, {
        name,
        obj,
        transform: t,
        restRot: t.getLocalRotation(),
        restPos: t.getLocalPosition(),
        parentInRoot,
        cmToLocal: rootScale / parentScale,
        posed: false
      })
    }
    if (missing.length > 0) print(`[Articulation] ERROR: ${sex} lacks ${missing.length} pivot(s): ${missing.slice(0, 8).join(", ")}`)
    if (rotatedFrames > 0) print(`[Articulation] ${sex}: ${rotatedFrames} pivot parent frame(s) rotated vs the root; axes converted`)
    return {sex, pivots, segmentInner: sel.getSegmentInnerPivots(sex), unbatched: []}
  }

  private countInner(s: SkeletonPivots | null): number {
    if (!s) return 0
    let n = 0
    s.segmentInner.forEach((inner) => {
      if (inner.length > 0) n++
    })
    return n
  }

  private logPose(label: string): void {
    const m = this.measurePivots()
    const id = this.activeMovementId
    print(
      `[Articulation] ${label}: ${id ?? "none"}=${id ? this.getValue(id).toFixed(2) : "-"} ` +
        `posedPivots=${Object.keys(m.anglesDeg).length} maxJointErrorDeg=${m.maxErrorDeg.toFixed(2)} ` +
        `maleVsFemaleMaxDiffDeg=${m.maxSexDiffDeg.toFixed(4)}`
    )
  }
}
