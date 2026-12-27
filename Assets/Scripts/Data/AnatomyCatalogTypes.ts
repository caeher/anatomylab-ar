/** Runtime catalog types (subset of docs/architecture.md §5.1; no source inventory). */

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

export interface LocalizedText {
  en: string
  es: string
}

/** cm, in the local space of the skeleton wrapper root (Skeleton_*_Root): feet at y = 0, front +Z. */
export interface BoxCm {
  center: CatalogVec3
  size: CatalogVec3
}

export interface AnatomyRegion {
  id: string
  order: number
  name: LocalizedText
  summary: LocalizedText
  /** Groups whose primary regionId is this region. */
  groupIds: string[]
}

export interface AnatomyGroup {
  groupId: string
  regionId: string
  alsoShownInRegionIds: string[]
  laterality: string
  name: LocalizedText
  description: LocalizedText
  dimorphismNote?: LocalizedText
  anchorCm: {male: CatalogVec3; female: CatalogVec3}
  collidersCm: {male: BoxCm[]; female: BoxCm[]}
}

export interface SkeletonInfo {
  sex: string
  rootNode: string
  heightCm: number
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
  skeletons: SkeletonInfo[]
  regions: AnatomyRegion[]
  groups: AnatomyGroup[]
  attributions: Attribution[]
  adaptationNotes: LocalizedText
}
