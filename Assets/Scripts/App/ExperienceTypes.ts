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

export interface ExperienceContext {
  placed: boolean
  mode: SkeletonMode
  regionId: string | null
  filterStyle: FilterStyle
  selectedGroupId: string | null
}

export type AppCommand =
  | {type: "CONFIRM_PLACEMENT"}
  | {type: "SET_MODE"; mode: SkeletonMode}
  | {type: "SET_REGION"; regionId: string | null; style?: FilterStyle}
  | {type: "SELECT_GROUP"; groupId: string}
  | {type: "CLEAR_SELECTION"}
  | {type: "RESET"}

/**
 * Optional catalog-backed predicate (wired in Milestone 3). Returns whether a group stays
 * visible/selectable under a region filter. When absent, selection is kept across region changes.
 */
export type GroupVisibilityPredicate = (groupId: string, regionId: string, style: FilterStyle) => boolean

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
  dockVisible: boolean
  placementSource: PlacementSource | null
  /** World Query floor height (world Y, cm); null until measured. */
  measuredFloorY: number | null
  /** v2 coverage (§8.13): `grp_*` units indexed per skeleton (273 each). */
  indexedUnits: {male: number; female: number}
  /** `pivot_*` nodes indexed per skeleton (137 each). */
  indexedPivots: {male: number; female: number}
  /** Catalog unit IDs missing on either skeleton (empty = full coverage). */
  missingUnitIds: string[]
  /** Skeleton draw calls right now (merged batches + per-unit draws), per skeleton (§8.11). */
  activeDrawBatches: {male: number; female: number}
}

/**
 * world_query: confirmed on a fresh gaze floor hit; floor_click: pointer ray onto the measured floor;
 * fallback: explicit/confirmed deterministic fallback; fallback_auto: editor auto-placement after the delay.
 */
export type PlacementSource = "world_query" | "floor_click" | "fallback" | "fallback_auto"

export const INITIAL_CONTEXT: Readonly<ExperienceContext> = Object.freeze({
  placed: false,
  mode: "side_by_side",
  regionId: null,
  filterStyle: "dim",
  selectedGroupId: null
})

export function createInitialContext(): ExperienceContext {
  return {...INITIAL_CONTEXT}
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
  isGroupVisible?: GroupVisibilityPredicate
): ExperienceContext {
  switch (cmd.type) {
    case "CONFIRM_PLACEMENT":
      // Placement always lands in the default comparison view.
      return {...c, placed: true, mode: "side_by_side"}

    case "SET_MODE":
      // Region and selection are preserved: group IDs exist on both skeletons.
      return {...c, mode: cmd.mode}

    case "SET_REGION": {
      const style = cmd.style ?? c.filterStyle
      let selectedGroupId = c.selectedGroupId
      if (selectedGroupId && cmd.regionId && isGroupVisible && !isGroupVisible(selectedGroupId, cmd.regionId, style)) {
        selectedGroupId = null
      }
      return {...c, regionId: cmd.regionId, filterStyle: style, selectedGroupId}
    }

    case "SELECT_GROUP": {
      if (!c.placed) return c
      if (c.regionId && c.filterStyle === "isolate" && isGroupVisible && !isGroupVisible(cmd.groupId, c.regionId, "isolate")) {
        return c
      }
      // Selecting the already-selected group toggles it off.
      const selectedGroupId = c.selectedGroupId === cmd.groupId ? null : cmd.groupId
      return {...c, selectedGroupId}
    }

    case "CLEAR_SELECTION":
      return {...c, selectedGroupId: null}

    case "RESET":
      return createInitialContext()
  }
}

export function contextsEqual(a: ExperienceContext, b: ExperienceContext): boolean {
  return (
    a.placed === b.placed &&
    a.mode === b.mode &&
    a.regionId === b.regionId &&
    a.filterStyle === b.filterStyle &&
    a.selectedGroupId === b.selectedGroupId
  )
}

export const MODE_LABELS: Readonly<Record<SkeletonMode, string>> = Object.freeze({
  side_by_side: "Side-by-Side",
  male: "Male",
  female: "Female"
})
