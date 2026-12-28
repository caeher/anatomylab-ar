import {SexKey} from "../Data/AnatomyCatalogTypes"
import {
  ArticulationSnapshot,
  CardSnapshot,
  ExperienceContext,
  ExperienceSnapshot,
  ExperienceState,
  MotionSnapshot,
  PartsPanelSnapshot,
  PlacementSource,
  SkeletonMode,
  Vec3Tuple
} from "../App/ExperienceTypes"

/**
 * Read-only LEAF verification hooks (docs/architecture.md §3.5, criteria §6.4).
 *
 * TestHooks only READS. It exposes no command, no state machine and no controller reference, so a
 * test cannot skip the real interaction: scenarios must press the real dock / Regions buttons and
 * pinch the real `grp_*_hit` targets. Every value returned is a fresh copy (frozen at the top level),
 * so callers cannot mutate Lens state through it either.
 */

/** Snapshot consumed by LEAF assertions. The first block is exactly the §3.5 contract. */
export interface TestSnapshot {
  // ---- §3.5 contract ----
  state: ExperienceState
  context: ExperienceContext
  anchorScale: Vec3Tuple
  /** From the real mesh world bounds (cm). */
  heightsCm: {male: number; female: number}
  /** Lowest mesh point relative to the floor anchor (cm). */
  floorYcm: {male: number; female: number}
  activeRoots: string[]
  highlightedNodes: string[]
  visibleCardCount: number

  // ---- §6.4 helpers ----
  /** English card title ("Hip Bone · Left"), null when no card is visible. */
  cardTitle: string | null
  /** Spanish card subtitle ("Coxal izquierdo"), null when no card is visible. */
  cardSubtitle: string | null
  /** Units enabled in the hierarchy on any active skeleton (271 = everything shown). */
  activeGroupCount: number
  /** Units both shown and pickable on any active skeleton (`list` units only while isolated). */
  pickableGroupCount: number

  // ---- Diagnostics (read-only detail behind the counts above) ----
  mode: SkeletonMode
  activeRegionId: string | null
  filterStyle: ExperienceContext["filterStyle"]
  selectedGroupId: string | null
  /** Local X of each skeleton wrapper under the floor anchor (cm). */
  rootLocalX: {male: number; female: number}
  /** Highlighted nodes qualified by skeleton root, e.g. "Skeleton_Female_Root/grp_pelvis_hip_L". */
  highlightedNodePaths: string[]
  activeGroupIds: string[]
  pickableGroupIds: string[]
  cardSkeleton: SexKey | null
  regionsPanelOpen: boolean
  studyText: string
  dockVisible: boolean
  anchorWorldPosition: Vec3Tuple
  anchorYawDeg: number
  placementSource: PlacementSource | null
  /** World Query floor height (world Y, cm); null until measured. */
  measuredFloorY: number | null

  // ---- §8.13 v2 coverage / B2 performance (read-only) ----
  /** `grp_*` units indexed per skeleton; 271 = catalog. */
  indexedUnits: {male: number; female: number}
  /** `pivot_*` nodes indexed per skeleton; 137 = catalog. */
  indexedPivots: {male: number; female: number}
  /** Catalog unit IDs missing on either skeleton (empty = full coverage). */
  missingUnitIds: string[]
  /** Skeleton draw calls right now (merged batches + per-unit draws), per skeleton. */
  activeDrawBatches: {male: number; female: number}

  // ---- §8.13 v2-2 reachability & articulation (read-only) ----
  /** `Bones` list: open, level, page / pages and the visible Btn_Part_* items. */
  partsPanel: PartsPanelSnapshot
  /** Active movement: ID, playback, own and effective value, range, step, card readout. */
  motion: MotionSnapshot
  /** Live pivot rotation away from rest (deg) per skeleton; only pivots not at rest. */
  pivotAnglesDeg: Record<string, {male: number; female: number}>
  /** 0 = every pivot of both skeletons at its saved rest rotation. */
  maxJointErrorDeg: number
  maxJointOffsetCm: number
  /** Max |male - female| pivot angle (deg): ~0 = both skeletons move in sync. */
  maxSexAngleDiffDeg: number
  posed: boolean
  poseResetSeq: number
  articulation: ArticulationSnapshot
  /** Units hidden to reveal the selected occluded unit (§8.3). */
  revealHiddenIds: string[]
  /** Card movement / navigation controls. */
  card: CardSnapshot
  dockResetPoseVisible: boolean
}

/** Where to aim a real pinch at one group on one skeleton. */
export interface GroupTarget {
  groupId: string
  skeleton: SexKey
  /** Name of the skeleton wrapper root the target lives under (e.g. "Skeleton_Female_Root"). */
  rootName: string
  nodeName: string
  /** uniqueIdentifier of the "<groupId>_hit" child carrying the Interactable (aim pinches here). */
  uniqueId: string
  hitName: string
  enabled: boolean
  /** World position of the group's catalog card anchor (cm). */
  anchorWorld: Vec3Tuple
}

/** Stable scene names (§3.5) as they exist in this scene. */
export interface SceneNodeNames {
  floorAnchor: string
  placementGuide: string
  dock: string
  regionsPanel: string
  infoCard: string
  partsPanel: string
  skeletonRoots: {male: string; female: string}
  /** Dock, Regions panel and card buttons LEAF presses (Btn_*). */
  buttons: string[]
}

/** What AppBootstrap provides; TestHooks only calls these readers. */
export interface TestHookSource {
  readSnapshot(): ExperienceSnapshot
  readGroupTarget(groupId: string, skeleton: SexKey): GroupTarget | null
  readSceneNodeNames(): SceneNodeNames
  readRegionIds(): string[]
  readRegionGroupIds(regionId: string): string[]
  /** Live world position (cm) of a unit's card anchor; follows the bone through its pivots. */
  readUnitWorldAnchor(groupId: string, skeleton: SexKey): Vec3Tuple | null
}

/** The global handle (`globalThis.__anatomyLabApp`). Strictly read-only. */
export interface AnatomyLabTestApi {
  readonly version: string
  getSnapshot(): TestSnapshot
  getGroupTarget(groupId: string, skeleton: SexKey): GroupTarget | null
  getSceneNodeNames(): SceneNodeNames
  /** All 9 region IDs in catalog order. */
  getRegionIds(): string[]
  /** Group IDs shown by a region filter (primary members + alsoShownInRegionIds). */
  getRegionGroupIds(regionId: string): string[]
  /**
   * v2-3: live world position (cm) of a unit's anchor on one skeleton, read from the scene each call.
   * It moves with every pivot above the unit, so a scenario can prove hierarchical movement
   * (descendant displaced, unrelated bone static). Null when the unit is unknown.
   */
  getUnitWorldAnchor(groupId: string, skeleton: SexKey): Vec3Tuple | null
}

/** Name of the global property that carries the read-only API. */
export const TEST_HOOKS_GLOBAL = "__anatomyLabApp"

/** Typed view of `globalThis` limited to the TestHooks property (no global type augmentation). */
type TestHooksGlobal = {[TEST_HOOKS_GLOBAL]?: AnatomyLabTestApi}
const hooksGlobal = globalThis as unknown as TestHooksGlobal

/** Reads `globalThis.__anatomyLabApp` (undefined until AppBootstrap has awoken). */
export function getAnatomyLabTestApi(): AnatomyLabTestApi | undefined {
  return hooksGlobal[TEST_HOOKS_GLOBAL]
}

const API_VERSION = "v2-3"

const copy3 = (v: Vec3Tuple): Vec3Tuple => [v[0], v[1], v[2]]

export class TestHooks {
  private api: AnatomyLabTestApi | null = null

  constructor(private readonly source: TestHookSource) {}

  /** Publishes the read-only API on `globalThis.__anatomyLabApp`. */
  install(): void {
    const source = this.source
    const api: AnatomyLabTestApi = Object.freeze({
      version: API_VERSION,
      getSnapshot: () => TestHooks.toTestSnapshot(source.readSnapshot()),
      getGroupTarget: (groupId: string, skeleton: SexKey) => {
        const t = source.readGroupTarget(groupId, skeleton)
        return t ? Object.freeze({...t, anchorWorld: copy3(t.anchorWorld)}) : null
      },
      getSceneNodeNames: () => {
        const n = source.readSceneNodeNames()
        return Object.freeze({...n, skeletonRoots: {...n.skeletonRoots}, buttons: n.buttons.slice()})
      },
      getRegionIds: () => source.readRegionIds().slice(),
      getRegionGroupIds: (regionId: string) => source.readRegionGroupIds(regionId).slice(),
      getUnitWorldAnchor: (groupId: string, skeleton: SexKey) => {
        const p = source.readUnitWorldAnchor(groupId, skeleton)
        return p ? copy3(p) : null
      }
    })
    this.api = api
    hooksGlobal[TEST_HOOKS_GLOBAL] = api
  }

  /** Removes the global, but only if it is still ours (a newer Lens instance may own it). */
  uninstall(): void {
    if (this.api && hooksGlobal[TEST_HOOKS_GLOBAL] === this.api) delete hooksGlobal[TEST_HOOKS_GLOBAL]
    this.api = null
  }

  /** Maps the internal snapshot to the test contract with defensive copies. */
  static toTestSnapshot(s: ExperienceSnapshot): TestSnapshot {
    return Object.freeze({
      state: s.state,
      context: {...s.context, motion: {...s.context.motion}},
      anchorScale: copy3(s.anchorScale),
      heightsCm: {...s.heightsCm},
      floorYcm: {...s.floorYcm},
      activeRoots: s.activeRoots.slice(),
      highlightedNodes: s.highlightedNodes.slice(),
      visibleCardCount: s.visibleCardCount,
      cardTitle: s.cardTitle,
      cardSubtitle: s.cardSubtitle,
      activeGroupCount: s.activeGroupIds.length,
      pickableGroupCount: s.interactiveGroupIds.length,
      mode: s.mode,
      activeRegionId: s.activeRegionId,
      filterStyle: s.filterStyle,
      selectedGroupId: s.selectedGroupId,
      rootLocalX: {...s.rootLocalX},
      highlightedNodePaths: s.highlightedNodePaths.slice(),
      activeGroupIds: s.activeGroupIds.slice(),
      pickableGroupIds: s.interactiveGroupIds.slice(),
      cardSkeleton: s.cardSkeleton,
      regionsPanelOpen: s.regionsPanelOpen,
      studyText: s.studyText,
      dockVisible: s.dockVisible,
      anchorWorldPosition: copy3(s.anchorWorldPosition),
      anchorYawDeg: s.anchorYawDeg,
      placementSource: s.placementSource,
      measuredFloorY: s.measuredFloorY,
      indexedUnits: {...s.indexedUnits},
      indexedPivots: {...s.indexedPivots},
      missingUnitIds: s.missingUnitIds.slice(),
      activeDrawBatches: {...s.activeDrawBatches},
      partsPanel: {...s.partsPanel, items: s.partsPanel.items.map((i) => ({...i}))},
      motion: {...s.motion, available: s.motion.available.slice()},
      pivotAnglesDeg: TestHooks.copyAngles(s.pivotAnglesDeg),
      maxJointErrorDeg: s.maxJointErrorDeg,
      maxJointOffsetCm: s.maxJointOffsetCm,
      maxSexAngleDiffDeg: s.maxSexAngleDiffDeg,
      posed: s.posed,
      poseResetSeq: s.poseResetSeq,
      articulation: {
        ...s.articulation,
        indexedPivots: {...s.articulation.indexedPivots},
        values: {...s.articulation.values},
        unbatchedSegments: {
          male: s.articulation.unbatchedSegments.male.slice(),
          female: s.articulation.unbatchedSegments.female.slice()
        }
      },
      revealHiddenIds: s.revealHiddenIds.slice(),
      card: {...s.card, motionButtons: s.card.motionButtons.slice()},
      dockResetPoseVisible: s.dockResetPoseVisible
    })
  }

  private static copyAngles(a: Record<string, {male: number; female: number}>): Record<string, {male: number; female: number}> {
    const out: Record<string, {male: number; female: number}> = {}
    for (const k of Object.keys(a)) out[k] = {male: a[k].male, female: a[k].female}
    return out
  }
}
