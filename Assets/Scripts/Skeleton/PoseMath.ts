/**
 * Pure, deterministic joint math for the v2 articulation (docs/architecture.md §8.4, §8.6, §8.7, §8.11).
 *
 * No scene access and no Lens types: quaternions are `[w, x, y, z]` tuples and vectors `[x, y, z]`
 * tuples, so every function can be unit-tested (or replayed by LEAF) without a running Lens.
 *
 * Conventions (§8.4):
 * - Axes, translations and curves are expressed in the skeleton root's rest frame (+X body left, +Y up,
 *   +Z front, cm). Catalog drives are already expanded (no chain / {S} / {LR}) and mirrored.
 * - A movement value is relative to the rest pose: 0 = rest, clamped to [min, max] (§8.7 rule 6).
 * - Each drive maps 0..max to 0..atMax and 0..min to 0..atMin, linearly in both legs (§8.7 rule 1).
 */

import {Companion, Drive, MovementRecord} from "../Data/AnatomyCatalogTypes"

export type Quat = [number, number, number, number]
export type Vec3T = [number, number, number]

export const DEG2RAD = Math.PI / 180
export const RAD2DEG = 180 / Math.PI

/** Smooth return to rest (§8.11). */
export const RESET_POSE_SEC = 0.4
/** One `+` / `-` step (§8.11). */
export const STEP_SEC = 0.25
/** `hold` companions fade in / out over this time around the main movement (§8.7 rule 5). */
export const HOLD_BLEND_SEC = 0.4

// ---- Scalars -----------------------------------------------------------------------

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v
}

/** Physiological ROM clamp for one movement (§8.7 rule 6). */
export function clampToRange(value: number, m: {min: number; max: number}): number {
  return clamp(value, Math.min(m.min, m.max), Math.max(m.min, m.max))
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

/** Hermite smoothstep on [0, 1]: zero slope at both ends (easing at the extremes, §8.11). */
export function smoothstep(u: number): number {
  const x = clamp(u, 0, 1)
  return x * x * (3 - 2 * x)
}

/** Exact inverse of `smoothstep` on [0, 1]. */
export function inverseSmoothstep(y: number): number {
  const v = clamp(y, 0, 1)
  return 0.5 - Math.sin(Math.asin(1 - 2 * v) / 3)
}

/**
 * §8.7 rule 1: piecewise-linear map of a movement value to a drive quantity.
 * 0 -> 0; 0..max -> 0..atMax; 0..min -> 0..atMin.
 */
export function interpolateDrive(value: number, min: number, max: number, atMin: number, atMax: number): number {
  if (value >= 0) return max > 0 ? (atMax * Math.min(value, max)) / max : 0
  return min < 0 ? (atMin * Math.max(value, min)) / min : 0
}

/** Same rule applied per component to a translation (cm). */
export function interpolateTranslation(
  value: number,
  min: number,
  max: number,
  atMin: number[] | undefined,
  atMax: number[] | undefined
): Vec3T {
  const a = atMin ?? [0, 0, 0]
  const b = atMax ?? [0, 0, 0]
  return [
    interpolateDrive(value, min, max, a[0] ?? 0, b[0] ?? 0),
    interpolateDrive(value, min, max, a[1] ?? 0, b[1] ?? 0),
    interpolateDrive(value, min, max, a[2] ?? 0, b[2] ?? 0)
  ]
}

/** §8.7 rule 4: `[value, rotationDeg, [x, y, z] cm]` keyframes, linear, clamped to the ends. */
export function interpolateCurve(curve: [number, number, number[]][], value: number): {deg: number; t: Vec3T} {
  if (!curve || curve.length === 0) return {deg: 0, t: [0, 0, 0]}
  const first = curve[0]
  const last = curve[curve.length - 1]
  if (value <= first[0]) return {deg: first[1], t: [first[2][0], first[2][1], first[2][2]]}
  if (value >= last[0]) return {deg: last[1], t: [last[2][0], last[2][1], last[2][2]]}
  for (let i = 1; i < curve.length; i++) {
    const b = curve[i]
    if (value <= b[0]) {
      const a = curve[i - 1]
      const span = b[0] - a[0]
      const u = span > 0 ? (value - a[0]) / span : 0
      return {
        deg: lerp(a[1], b[1], u),
        t: [lerp(a[2][0], b[2][0], u), lerp(a[2][1], b[2][1], u), lerp(a[2][2], b[2][2], u)]
      }
    }
  }
  return {deg: last[1], t: [last[2][0], last[2][1], last[2][2]]}
}

// ---- Quaternions ---------------------------------------------------------------------

export const QUAT_IDENTITY: Quat = [1, 0, 0, 0]

export function quatAxisAngle(axis: number[], deg: number): Quat {
  const x = axis[0] ?? 0
  const y = axis[1] ?? 0
  const z = axis[2] ?? 0
  const len = Math.sqrt(x * x + y * y + z * z)
  if (len < 1e-9 || Math.abs(deg) < 1e-9) return [1, 0, 0, 0]
  const h = (deg * DEG2RAD) / 2
  const s = Math.sin(h) / len
  return [Math.cos(h), x * s, y * s, z * s]
}

/** Hamilton product a·b (apply b first, then a, for column vectors). */
export function quatMul(a: Quat, b: Quat): Quat {
  return [
    a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
    a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
    a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
    a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]
  ]
}

/** Inverse of a unit quaternion. */
export function quatConj(q: Quat): Quat {
  return [q[0], -q[1], -q[2], -q[3]]
}

export function quatNormalize(q: Quat): Quat {
  const n = Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3])
  return n < 1e-12 ? [1, 0, 0, 0] : [q[0] / n, q[1] / n, q[2] / n, q[3] / n]
}

export function quatRotate(q: Quat, v: number[]): Vec3T {
  const p: Quat = [0, v[0] ?? 0, v[1] ?? 0, v[2] ?? 0]
  const r = quatMul(quatMul(q, p), quatConj(q))
  return [r[1], r[2], r[3]]
}

/** Rotation angle of a unit quaternion relative to identity, in degrees (0 = rest). */
export function quatAngleDeg(q: Quat): number {
  const w = Math.min(1, Math.abs(q[0]))
  return 2 * Math.acos(w) * RAD2DEG
}

/** Angle between two unit quaternions, in degrees. */
export function quatAngleBetweenDeg(a: Quat, b: Quat): number {
  const d = Math.min(1, Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]))
  return 2 * Math.acos(d) * RAD2DEG
}

export function isIdentityQuat(q: Quat, epsDeg: number = 1e-4): boolean {
  return quatAngleDeg(q) <= epsDeg
}

// ---- Playback --------------------------------------------------------------------------

/**
 * Cyclic play (§8.11): 0 -> max -> min -> 0, repeated, starting from the current value, eased at the
 * extremes. The cycle is an oscillation between `min` and `max`: leg 0 rises min -> max, leg 1 falls
 * max -> min, each eased with smoothstep, so it passes 0 on the way. `phase` is in [0, 2).
 * In `pct` movements min = 0, so the cycle is 0 -> 100 -> 0.
 */
export interface CycleState {
  phase: number
}

/** Value on the cycle at `phase`. */
export function cycleValue(phase: number, min: number, max: number): number {
  const p = ((phase % 2) + 2) % 2
  if (p < 1) return lerp(min, max, smoothstep(p))
  return lerp(max, min, smoothstep(p - 1))
}

/** Phase that reproduces `value` heading toward max (or toward min when already at max). */
export function cyclePhaseFor(value: number, min: number, max: number, rising: boolean = true): number {
  if (max <= min) return 0
  const y = clamp((value - min) / (max - min), 0, 1)
  if (rising && y < 1) return inverseSmoothstep(y)
  // Falling leg: value = max - (max - min) * s(u)  =>  s(u) = 1 - y.
  return 1 + inverseSmoothstep(1 - y)
}

/**
 * Advances the cycle by `dt` seconds at `speed` units/s (average speed along a leg).
 * Returns the new phase. Degenerate ranges never move.
 */
export function advanceCycle(phase: number, dt: number, speed: number, min: number, max: number): number {
  const span = max - min
  if (span <= 0 || speed <= 0 || dt <= 0) return phase
  const next = phase + (dt * speed) / span
  return next % 2
}

/** Target of one `+` / `-` step, stopping at the limit (§8.11). */
export function stepTarget(value: number, dir: 1 | -1, step: number, min: number, max: number): number {
  return clamp(value + dir * Math.abs(step), Math.min(min, max), Math.max(min, max))
}

/** Eased transition used by step (0.25 s) and Reset Pose (0.4 s). `t` in seconds since start. */
export function transitionValue(from: number, to: number, t: number, duration: number): number {
  if (duration <= 0 || t >= duration) return to
  return lerp(from, to, smoothstep(t / duration))
}

// ---- Pose evaluation -------------------------------------------------------------------

/** The pose of one pivot relative to its rest transform, in the skeleton root's rest frame. */
export interface PivotPose {
  /** Rotation about the pivot centre. */
  q: Quat
  /** Translation offset in cm (already multiplied by the sex's translation scale). */
  t: Vec3T
}

/** Movement value (own value set by the user) and, per driver movement, its `hold` blend in [0, 1]. */
export interface PoseInput {
  values: ReadonlyMap<string, number>
  holdBlend: ReadonlyMap<string, number>
}

/** True when `c` is a constant `hold` companion. */
export function isHoldCompanion(c: Companion): boolean {
  return typeof c.hold === "number"
}

export function hasHoldCompanions(m: MovementRecord): boolean {
  for (const c of m.companions) if (isHoldCompanion(c)) return true
  return false
}

/**
 * §8.7 rule 5: effective value per movement from its own value and its companions, clamped.
 * - `hold` companions SET the target ("fija"): eff = lerp(own, hold, blend), so at full blend the
 *   target sits exactly at `hold` and returns to its own value as the blend fades (0.4 s).
 * - `atMin` / `atMax` companions add a linear contribution of the driver's value (a driver at 0
 *   contributes 0, so selecting another bone never snaps the pose).
 * Companions are not chained: every contribution depends only on the driver's OWN value and blend,
 * so a companion never activates its own companions. Applied in catalog order (deterministic).
 */
export function effectiveValues(
  movements: ReadonlyArray<MovementRecord>,
  byId: ReadonlyMap<string, MovementRecord>,
  input: PoseInput
): Map<string, number> {
  const eff = new Map<string, number>()
  input.values.forEach((v, id) => {
    if (v !== 0) eff.set(id, v)
  })
  // Pass 1: holds (override, blended).
  for (const m of movements) {
    const blend = input.holdBlend.get(m.movementId) ?? 0
    if (blend <= 0) continue
    for (const c of m.companions) {
      if (!isHoldCompanion(c) || !byId.has(c.movementId)) continue
      const own = input.values.get(c.movementId) ?? 0
      eff.set(c.movementId, lerp(own, c.hold as number, Math.min(1, blend)))
    }
  }
  // Pass 2: linear companions (additive).
  for (const m of movements) {
    if (m.companions.length === 0) continue
    const own = input.values.get(m.movementId) ?? 0
    if (own === 0) continue
    for (const c of m.companions) {
      if (isHoldCompanion(c) || !byId.has(c.movementId)) continue
      const add = interpolateDrive(own, m.min, m.max, c.atMin ?? 0, c.atMax ?? 0)
      if (add === 0) continue
      eff.set(c.movementId, (eff.get(c.movementId) ?? 0) + add)
    }
  }
  eff.forEach((v, id) => {
    const m = byId.get(id)
    if (m) eff.set(id, clampToRange(v, m))
  })
  return eff
}

/**
 * Computes every non-rest pivot pose from the movement values (§8.7). One pose map serves BOTH
 * skeletons; only `translationScale` differs per sex (female 0.9551 / catalog value).
 *
 * - Rotations about `axis` by the interpolated angle; `curve` drives use their keyframes.
 * - `frame: "thorax"` (rule 3): the target is arm-vs-thorax, so the pivot gets
 *   (R_prev)⁻¹ · R_target, where R_prev composes the earlier drives of the same movement (clavicle,
 *   scapula), which sit on its ancestor chain.
 * - Several movements on one pivot multiply in catalog (joints.json) order (rule 6).
 */
export function evaluatePose(
  movements: ReadonlyArray<MovementRecord>,
  byId: ReadonlyMap<string, MovementRecord>,
  input: PoseInput,
  translationScale: number
): Map<string, PivotPose> {
  const eff = effectiveValues(movements, byId, input)
  const out = new Map<string, PivotPose>()
  if (eff.size === 0) return out
  const get = (pivot: string): PivotPose => {
    let p = out.get(pivot)
    if (!p) {
      p = {q: [1, 0, 0, 0], t: [0, 0, 0]}
      out.set(pivot, p)
    }
    return p
  }
  for (const m of movements) {
    const value = eff.get(m.movementId) ?? 0
    if (value === 0 || m.drives.length === 0) continue
    let prev: Quat = [1, 0, 0, 0]
    for (const d of m.drives) {
      const r = driveRotation(d, value, m)
      let q = r.q
      if (d.frame === "thorax") q = quatMul(quatConj(prev), q)
      else prev = quatMul(prev, r.q)
      const hasRot = !isIdentityQuat(q, 1e-7)
      const t = r.t
      const hasT = t[0] !== 0 || t[1] !== 0 || t[2] !== 0
      if (!hasRot && !hasT) continue
      const pose = get(d.pivotNode)
      if (hasRot) pose.q = quatNormalize(quatMul(pose.q, q))
      if (hasT) {
        pose.t[0] += t[0] * translationScale
        pose.t[1] += t[1] * translationScale
        pose.t[2] += t[2] * translationScale
      }
    }
  }
  return out
}

/** Rotation and translation one drive contributes at `value`. */
export function driveRotation(d: Drive, value: number, m: {min: number; max: number}): {q: Quat; t: Vec3T} {
  if (d.curve && d.curve.length > 0) {
    const c = interpolateCurve(d.curve, value)
    return {q: d.axis ? quatAxisAngle(d.axis, c.deg) : [1, 0, 0, 0], t: c.t}
  }
  let q: Quat = [1, 0, 0, 0]
  if (d.axis && (d.atMin !== undefined || d.atMax !== undefined)) {
    q = quatAxisAngle(d.axis, interpolateDrive(value, m.min, m.max, d.atMin ?? 0, d.atMax ?? 0))
  }
  let t: Vec3T = [0, 0, 0]
  if (d.translateAtMin || d.translateAtMax) {
    t = interpolateTranslation(value, m.min, m.max, d.translateAtMin, d.translateAtMax)
  }
  return {q, t}
}

// ---- Card readout ------------------------------------------------------------------------

const UNIT_SUFFIX: Record<string, string> = {deg: "°", mm: " mm", pct: "%"}

export function formatMotionNumber(v: number): string {
  const r = Math.round(v)
  return `${Math.abs(r) < 1e-9 ? 0 : r}`
}

/**
 * Card value label (§8.11): the shown value is `value + anatomicalAtRest`, named after its direction
 * (`Flexion 60°`, `Extension 20°`) when the movement has a negative name.
 */
export function formatMotionValue(
  m: Pick<MovementRecord, "unit" | "anatomicalAtRest" | "positiveName" | "negativeName">,
  value: number
): string {
  const shown = value + (m.anatomicalAtRest ?? 0)
  const suffix = UNIT_SUFFIX[m.unit] ?? ""
  if (m.negativeName) {
    const name = shown < -0.5 ? m.negativeName.en : m.positiveName.en
    return `${name} ${formatMotionNumber(Math.abs(shown))}${suffix}`
  }
  return `${m.positiveName.en} ${formatMotionNumber(shown)}${suffix}`
}

/** Range label in displayed (anatomical) units, e.g. `0 to 150°`. */
export function formatMotionRange(m: Pick<MovementRecord, "unit" | "anatomicalAtRest" | "min" | "max">): string {
  const rest = m.anatomicalAtRest ?? 0
  const suffix = UNIT_SUFFIX[m.unit] ?? ""
  return `${formatMotionNumber(m.min + rest)} to ${formatMotionNumber(m.max + rest)}${suffix}`
}
