/**
 * Runtime catalog types, schema 2.0 (docs/architecture.md §5.1 + §8.10; no source inventory).
 * Coordinates are cm in the local space of the skeleton wrapper root (Skeleton_*_Root): feet at y = 0,
 * +X = the body's left, +Y up, +Z front. Motion angles are degrees relative to the rest pose.
 */

export type RegionId =
  | "region_01_head_neck"
  | "region_02_spine"
  | "region_03_thorax"
  | "region_04_shoulder_arms"
  | "region_05_hands"
  | "region_06_pelvis"
  | "region_07_thighs_legs"
  | "region_08_feet"
  | "region_09_cartilage_joints"

export type Laterality = "left" | "right" | "midline" | "bilateral"
export type SexKey = "male" | "female"
export type CatalogVec3 = number[]

/** §8.3: how a unit is reached — direct pinch from afar, pinch up close, or only via the Bones list. */
export type AccessClass = "direct" | "near" | "list"
export type MotionRole = "moving" | "fixed"
export type MotionType = "rotation" | "translation" | "composite"
export type MotionUnit = "deg" | "mm" | "pct"
export type ReferenceStatus = "secondary_source" | "sources_differ" | "to_verify"

export interface LocalizedText {
  en: string
  es: string
}

/** cm, in the local space of the skeleton wrapper root (Skeleton_*_Root). */
export interface BoxCm {
  center: CatalogVec3
  size: CatalogVec3
}

export interface AnatomyRegion {
  id: string
  order: number
  name: LocalizedText
  summary: LocalizedText
  /** Units whose primary regionId is this region, in catalog order. */
  groupIds: string[]
}

/**
 * One selectable unit (`grp_*`), 271 per skeleton, each with a node of the same name in both GLBs.
 * The interface keeps the v1 name `AnatomyGroup` so existing scripts compile unchanged.
 */
export interface AnatomyGroup {
  groupId: string
  regionId: string
  alsoShownInRegionIds: string[]
  laterality: string
  name: LocalizedText
  description: LocalizedText
  dimorphismNote?: LocalizedText
  /** Set (`set_*`) this unit belongs to, or null. */
  setId: string | null
  access: AccessClass
  /** Rigid draw segment (§8.11): 20 per skeleton. */
  segmentId: string
  /** Units hidden while this one is selected (§8.3 hidden bones). */
  revealHides: string[]
  motionRole: MotionRole
  /** Direct parent pivot in the GLB; null only for units hanging from the root. */
  pivotNode: string | null
  jointId: string | null
  movementIds: string[]
  /** Present when motionRole = "fixed". */
  fixedNote?: LocalizedText
  anchorCm: {male: CatalogVec3; female: CatalogVec3}
  /** 1 to 4 boxes per sex, min side 1.2 cm. */
  collidersCm: {male: BoxCm[]; female: BoxCm[]}
}

/** Alias with the v2 vocabulary. */
export type AnatomyUnit = AnatomyGroup

/** A shortcut selection (`set_*`, 27): a list of unit IDs, no scene node. */
export interface AnatomySet {
  setId: string
  /** The v1 group ID this set replaces (`grp_` -> `set_`). */
  legacyGroupId: string
  regionId: string
  alsoShownInRegionIds: string[]
  laterality: string
  name: LocalizedText
  description: LocalizedText
  dimorphismNote?: LocalizedText
  unitIds: string[]
  movementIds: string[]
}

/** An empty `pivot_*` node of the GLB (§8.5). */
export interface PivotRecord {
  node: string
  parent: string | null
  /** Rest-pose centre in the wrapper root's space (cm). */
  centerCm: {male: CatalogVec3; female: CatalogVec3}
}

export interface JointRecord {
  jointId: string
  name: LocalizedText
  laterality: string
  pivotNodes: string[]
  movementIds: string[]
  /** Every unit that moves with this joint (all descendants of its pivots). */
  movedGroupIds: string[]
}

/** One pivot driven by a movement; already expanded (no chain, {S} or {LR}). */
export interface Drive {
  pivotNode: string
  axis?: CatalogVec3
  atMin?: number
  atMax?: number
  /** "thorax": the target angle is arm-vs-thorax (§8.7 rule 3). */
  frame?: "thorax"
  /** cm. */
  translateAtMin?: CatalogVec3
  translateAtMax?: CatalogVec3
  /** [movement value, rotation deg, translation cm] keyframes, linear (§8.7 rule 4). */
  curve?: [number, number, CatalogVec3][]
}

/** A movement that sets another one: constant `hold` or linear `atMin`/`atMax` (§8.7 rule 5). */
export interface Companion {
  movementId: string
  hold?: number
  atMin?: number
  atMax?: number
}

export interface MovementReference {
  text: string
  status: ReferenceStatus
}

/** 49 joint movements + 2 hand macros (macros have jointId = null and drive only companions). */
export interface MovementRecord {
  movementId: string
  jointId: string | null
  name: LocalizedText
  type: MotionType
  unit: MotionUnit
  positiveName: LocalizedText
  negativeName: LocalizedText | null
  min: number
  max: number
  default: number
  /** Anatomical angle of the rest pose; the card shows value + anatomicalAtRest. */
  anatomicalAtRest: number
  /** Units per second. */
  defaultSpeed: number
  step: number
  drives: Drive[]
  companions: Companion[]
  reference: MovementReference
  limitNote?: LocalizedText
}

export interface SkeletonInfo {
  sex: string
  rootNode: string
  glb: string
  heightCm: number
  triangles: number
  origin: string
}

export interface Attribution {
  title: string
  authors: string
  url: string
  license: string
  licenseUrl: string
  changes: string
}

export interface AnatomyCatalogData {
  schemaVersion: string
  units: string
  primaryLanguage: string
  /** Multiplier for drive translations per sex (§8.7 rule 4: female 0.9551). */
  translationScale: {male: number; female: number}
  skeletons: SkeletonInfo[]
  regions: AnatomyRegion[]
  /** The 271 selectable units (field name kept from schema 1.0). */
  groups: AnatomyGroup[]
  sets: AnatomySet[]
  pivots: PivotRecord[]
  joints: JointRecord[]
  movements: MovementRecord[]
  attributions: Attribution[]
  adaptationNotes: LocalizedText
}
