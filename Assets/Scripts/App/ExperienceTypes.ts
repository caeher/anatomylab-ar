/**
 * Shared types for the AnatomyLab AR experience.
 *
 * The experience state is DERIVED from a single context (docs/architecture.md §2.4):
 * mode, region and selection may coexist, so storing the state separately would allow
 * impossible combinations. `reduceContext` and `deriveState` are pure (no scene access),
 * which keeps them trivially testable from LEAF.
 */

export type ExperienceState = "PLACING" | "COMPARING" | "EXPLORING" | "INSPECTING" | "REGION_FILTER"

export type SkeletonMode = "side_by_side" | "male" | "female"

export type FilterStyle = "dim" | "isolate"

export type MotionPlayback = "idle" | "playing" | "paused"

/**
 * Articulation intent (§8.11). Articulation is a sub-state of INSPECTING, not a new state: the
 * context stores the INTENT; per-frame angles live in ArticulationController.
 */
export interface MotionContext {
  /** Movement chosen on the card (null = none / fixed unit / no selection). */
  movementId: string | null
  playback: MotionPlayback
  /** Counter: a repeated step must also notify, so every STEP_MOTION increments it. */
  stepSeq: number
  stepDir: 1 | -1
}

export interface ExperienceContext {
  placed: boolean
  mode: SkeletonMode
  regionId: string | null
  filterStyle: FilterStyle
  selectedGroupId: string | null
  motion: MotionContext
  /** Something is (or was asked to be) out of the rest pose. */
  posed: boolean
  /** Monotonic counter: incremented by RESET_POSE, MOVE and RESET; never returns to 0. */
  poseResetSeq: number
}

export type AppCommand =
  | {type: "CONFIRM_PLACEMENT"}
  | {type: "MOVE"}
  | {type: "SET_MODE"; mode: SkeletonMode}
  | {type: "SET_REGION"; regionId: string | null; style?: FilterStyle}
  | {type: "SELECT_GROUP"; groupId: string}
  | {type: "CLEAR_SELECTION"}
  | {type: "RESET"}
  | {type: "SELECT_MOTION"; movementId: string}
  | {type: "PLAY_MOTION"}
  | {type: "PAUSE_MOTION"}
  | {type: "STEP_MOTION"; direction: 1 | -1}
  | {type: "RESET_POSE"}

/**
 * Optional catalog-backed predicate (wired in Milestone 3). Returns whether a group stays
 * visible/selectable under a region filter. When absent, selection is kept across region changes.
 */
export type GroupVisibilityPredicate = (groupId: string, regionId: string, style: FilterStyle) => boolean

/** Catalog-backed lookup: movement IDs offered for a unit or set ID, in card order ([] = fixed). */
export type MovementLookup = (selectionId: string) => string[]

export type Vec3Tuple = [number, number, number]

/** Read-only snapshot consumed by LEAF TestHooks (architecture §3.5, LEAF criteria §6.4). */
export interface ExperienceSnapshot {
  state: ExperienceState
  context: ExperienceContext
  mode: SkeletonMode
  activeRegionId: string | null
  filterStyle: FilterStyle
  selectedGroupId: string | null
  anchorScale: Vec3Tuple
  anchorWorldPosition: Vec3Tuple
  anchorYawDeg: number
  /** Measured from real mesh bounds (world AABB), in cm. */
  heightsCm: {male: number; female: number}
  /** Lowest mesh point relative to the anchor, in cm (0 = resting on the floor). */
  floorYcm: {male: number; female: number}
  activeRoots: string[]
  /** Local X of each skeleton wrapper relative to the anchor. */
  rootLocalX: {male: number; female: number}
  /** Group node names showing the Selected material on active skeletons (2 in Side-by-Side). */
  highlightedNodes: string[]
  /** Same, qualified by root, e.g. "Skeleton_Female_Root/grp_pelvis_hip_L". */
  highlightedNodePaths: string[]
  /** Group IDs enabled in the hierarchy on any active skeleton. */
  activeGroupIds: string[]
  /** Group IDs both shown and pickable (region members). */
  interactiveGroupIds: string[]
  /** 0 or 1. */
  visibleCardCount: number
  cardTitle: string | null
  cardSubtitle: string | null
  cardSkeleton: "male" | "female" | null
  regionsPanelOpen: boolean
  studyText: string
  dockVisible: boolean
  placementSource: PlacementSource | null
  /** World Query floor height (world Y, cm); null until measured. */
  measuredFloorY: number | null
  /** v2 coverage (§8.13): `grp_*` units indexed per skeleton (271 each). */
  indexedUnits: {male: number; female: number}
  /** `pivot_*` nodes indexed per skeleton (137 each). */
  indexedPivots: {male: number; female: number}
  /** Catalog unit IDs missing on either skeleton (empty = full coverage). */
  missingUnitIds: string[]
  /** Skeleton draw calls right now (merged batches + per-unit draws), per skeleton (§8.11). */
  activeDrawBatches: {male: number; female: number}

  // ---- v2-2 reachability & articulation (§8.3, §8.11, §8.13) ----
  partsPanel: PartsPanelSnapshot
  motion: MotionSnapshot
  /** Live pivot rotation away from rest (deg), only pivots not at rest, per skeleton. */
  pivotAnglesDeg: Record<string, {male: number; female: number}>
  /** Largest live pivot deviation from its saved rest rotation over both skeletons (0 = rest). */
  maxJointErrorDeg: number
  /** Largest live pivot translation away from rest over both skeletons (cm). */
  maxJointOffsetCm: number
  /** Largest |male angle - female angle| over all pivots (deg): 0 = both skeletons in sync. */
  maxSexAngleDiffDeg: number
  posed: boolean
  poseResetSeq: number
  articulation: ArticulationSnapshot
  /** Units hidden right now to reveal the selected occluded unit (§8.3 `revealHides`). */
  revealHiddenIds: string[]
  card: CardSnapshot
  /** Dock Btn_ResetPose shown (only while posed). */
  dockResetPoseVisible: boolean
}

/** PartsPanel (`Bones`) state for LEAF (§8.13). */
export interface PartsPanelSnapshot {
  open: boolean
  /** "regions" (9 regions) -> "region" (sets + loose units) -> "set" (its units). */
  level: "regions" | "region" | "set"
  regionId: string | null
  setId: string | null
  title: string
  /** 0-based page and page count at the current level. */
  page: number
  pages: number
  /** The visible grid buttons (Btn_Part_0..8) and what each one opens/selects. */
  items: {hostName: string; id: string; kind: "region" | "set" | "unit"; label: string}[]
  selectAllVisible: boolean
}

/** Active movement as the card / LEAF sees it (§8.13). */
export interface MotionSnapshot {
  movementId: string | null
  playback: MotionPlayback
  /** Own value of the active movement, relative to rest (deg / mm / pct). */
  value: number
  /** Value after companions (§8.7 rule 5), still clamped to [min, max]. */
  effectiveValue: number
  min: number
  max: number
  step: number
  unit: string | null
  /** Card readout, e.g. "Flexion 60°" (value + anatomicalAtRest). */
  label: string | null
  /** Movement IDs the current selection offers ([] for fixed units / no selection). */
  available: string[]
}

export interface ArticulationSnapshot {
  ready: boolean
  /** Rest transforms saved per skeleton (137 each). */
  indexedPivots: {male: number; female: number}
  /** "idle" | "playing" | "stepping" | "resetting" | "blending" (hold companions fading in). */
  activity: string
  /** Every movement with a non-zero own value. */
  values: Record<string, number>
  /** Segments drawn per unit right now because a pivot inside them moved. */
  unbatchedSegments: {male: string[]; female: string[]}
}

/** Card articulation controls (§8.11) for LEAF. */
export interface CardSnapshot {
  motionVisible: boolean
  fixedNoteVisible: boolean
  motionLabel: string | null
  motionButtons: string[]
  playPauseLabel: string | null
  navVisible: boolean
  prevUnitId: string | null
  nextUnitId: string | null
  selectSetVisible: boolean
}

/**
 * world_query: confirmed on a fresh gaze floor hit; floor_click: pointer ray onto the measured floor;
 * fallback: explicit/confirmed deterministic fallback; fallback_auto: editor auto-placement after the delay.
 */
export type PlacementSource = "world_query" | "floor_click" | "fallback" | "fallback_auto"

export const INITIAL_MOTION: Readonly<MotionContext> = Object.freeze({
  movementId: null,
  playback: "idle",
  stepSeq: 0,
  stepDir: 1
} as MotionContext)

export const INITIAL_CONTEXT: Readonly<ExperienceContext> = Object.freeze({
  placed: false,
  mode: "side_by_side",
  regionId: null,
  filterStyle: "dim",
  selectedGroupId: null,
  motion: INITIAL_MOTION,
  posed: false,
  poseResetSeq: 0
} as ExperienceContext)

export function createInitialContext(): ExperienceContext {
  return {...INITIAL_CONTEXT, motion: {...INITIAL_MOTION}}
}

/** Playback after an interruption that keeps the pose: playing -> paused; idle stays idle. */
function interrupted(p: MotionPlayback): MotionPlayback {
  return p === "idle" ? "idle" : "paused"
}

/** Motion context when the selection becomes `selectedGroupId` (§8.11 SELECT_GROUP / CLEAR_SELECTION). */
function motionForSelection(
  c: ExperienceContext,
  selectedGroupId: string | null,
  movementsFor?: MovementLookup
): MotionContext {
  if (selectedGroupId === c.selectedGroupId) return c.motion
  if (!selectedGroupId) return {...c.motion, movementId: null, playback: interrupted(c.motion.playback)}
  const ids = movementsFor ? movementsFor(selectedGroupId) : []
  return {...c.motion, movementId: ids.length > 0 ? ids[0] : null, playback: "idle"}
}

/** Pose back to rest immediately or smoothly; the counter keeps growing (§8.11). */
function restPose(c: ExperienceContext, motion: MotionContext): Pick<ExperienceContext, "motion" | "posed" | "poseResetSeq"> {
  return {motion: {...motion, playback: "idle"}, posed: false, poseResetSeq: c.poseResetSeq + 1}
}

export function deriveState(c: ExperienceContext): ExperienceState {
  if (!c.placed) return "PLACING"
  if (c.selectedGroupId) return "INSPECTING"
  if (c.regionId) return "REGION_FILTER"
  return c.mode === "side_by_side" ? "COMPARING" : "EXPLORING"
}

/** Pure reducer: returns a new context, never mutates `c`. */
export function reduceContext(
  c: ExperienceContext,
  cmd: AppCommand,
  isGroupVisible?: GroupVisibilityPredicate,
  movementsFor?: MovementLookup
): ExperienceContext {
  switch (cmd.type) {
    case "CONFIRM_PLACEMENT":
      // Placement always lands in the default comparison view.
      return {...c, placed: true, mode: "side_by_side"}

    case "MOVE": {
      // Back to PLACING, keeping the mode; clears the selection; immediate rest pose (§2.4, §8.11).
      if (!c.placed) return c
      const motion: MotionContext = {...c.motion, movementId: null}
      return {...c, placed: false, selectedGroupId: null, ...restPose(c, motion)}
    }

    case "SET_MODE":
      // Region, selection, pose and playback are preserved: group IDs exist on both skeletons.
      return {...c, mode: cmd.mode}

    case "SET_REGION": {
      const style = cmd.style ?? c.filterStyle
      let selectedGroupId = c.selectedGroupId
      if (selectedGroupId && cmd.regionId && isGroupVisible && !isGroupVisible(selectedGroupId, cmd.regionId, style)) {
        selectedGroupId = null
      }
      // Hiding the selection pauses; the pose is kept.
      const motion = motionForSelection(c, selectedGroupId, movementsFor)
      return {...c, regionId: cmd.regionId, filterStyle: style, selectedGroupId, motion}
    }

    case "SELECT_GROUP": {
      if (!c.placed) return c
      if (c.regionId && c.filterStyle === "isolate" && isGroupVisible && !isGroupVisible(cmd.groupId, c.regionId, "isolate")) {
        return c
      }
      // Selecting the already-selected group toggles it off. The pose is kept: a moved bone can be selected.
      const selectedGroupId = c.selectedGroupId === cmd.groupId ? null : cmd.groupId
      return {...c, selectedGroupId, motion: motionForSelection(c, selectedGroupId, movementsFor)}
    }

    case "CLEAR_SELECTION":
      // Pauses and keeps the pose.
      return {...c, selectedGroupId: null, motion: motionForSelection(c, null, movementsFor)}

    case "RESET": {
      // Full initial context, back to PLACING, immediate rest pose; counters keep growing.
      const init = createInitialContext()
      return {
        ...init,
        motion: {...init.motion, stepSeq: c.motion.stepSeq},
        poseResetSeq: c.poseResetSeq + 1
      }
    }

    case "SELECT_MOTION": {
      // Ignored when the selection does not offer the movement. Changing movement pauses.
      if (!c.placed || !c.selectedGroupId || !movementsFor) return c
      if (movementsFor(c.selectedGroupId).indexOf(cmd.movementId) < 0) return c
      if (c.motion.movementId === cmd.movementId) return c
      return {...c, motion: {...c.motion, movementId: cmd.movementId, playback: interrupted(c.motion.playback)}}
    }

    case "PLAY_MOTION":
      // Only while INSPECTING with a movement.
      if (!c.placed || !c.selectedGroupId || !c.motion.movementId) return c
      return {...c, motion: {...c.motion, playback: "playing"}, posed: true}

    case "PAUSE_MOTION":
      // Keeps the angle.
      if (c.motion.playback !== "playing") return c
      return {...c, motion: {...c.motion, playback: "paused"}}

    case "STEP_MOTION":
      // Pauses, increments the counter (a repeated step also notifies), posed.
      if (!c.placed || !c.selectedGroupId || !c.motion.movementId) return c
      return {
        ...c,
        motion: {...c.motion, playback: "paused", stepSeq: c.motion.stepSeq + 1, stepDir: cmd.direction},
        posed: true
      }

    case "RESET_POSE":
      // Keeps the selection; valid in any placed state.
      if (!c.placed) return c
      return {...c, ...restPose(c, c.motion)}
  }
}

export function motionsEqual(a: MotionContext, b: MotionContext): boolean {
  return a.movementId === b.movementId && a.playback === b.playback && a.stepSeq === b.stepSeq && a.stepDir === b.stepDir
}

/** Compares every field, including the §8.11 counters: without them two consecutive steps would be lost. */
export function contextsEqual(a: ExperienceContext, b: ExperienceContext): boolean {
  return (
    a.placed === b.placed &&
    a.mode === b.mode &&
    a.regionId === b.regionId &&
    a.filterStyle === b.filterStyle &&
    a.selectedGroupId === b.selectedGroupId &&
    a.posed === b.posed &&
    a.poseResetSeq === b.poseResetSeq &&
    motionsEqual(a.motion, b.motion)
  )
}

export const MODE_LABELS: Readonly<Record<SkeletonMode, string>> = Object.freeze({
  side_by_side: "Side-by-Side",
  male: "Male",
  female: "Female"
})
