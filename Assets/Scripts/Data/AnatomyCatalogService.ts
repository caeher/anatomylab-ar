import {ANATOMY_CATALOG} from "./AnatomyCatalogGenerated"
import {
  AccessClass,
  AnatomyGroup,
  AnatomyRegion,
  AnatomySet,
  BoxCm,
  CatalogVec3,
  JointRecord,
  LocalizedText,
  MovementRecord,
  PivotRecord,
  SexKey,
  SkeletonInfo
} from "./AnatomyCatalogTypes"

const SIDE_EN: Record<string, string> = {left: "Left", right: "Right"}

/** Short region labels for compact buttons (full names stay in the catalog / card badge). */
const SHORT_REGION_LABELS: Record<string, string> = {
  region_01_head_neck: "Head & Neck",
  region_02_spine: "Spine",
  region_03_thorax: "Rib Cage",
  region_04_shoulder_arms: "Arms",
  region_05_hands: "Hands",
  region_06_pelvis: "Pelvis",
  region_07_thighs_legs: "Legs",
  region_08_feet: "Feet",
  region_09_cartilage_joints: "Cartilage"
}

/** Text shown on the single info card for one unit or set. */
export interface CardContent {
  groupId: string
  title: string
  subtitle: string
  regionBadge: string
  description: string
  /** Sex-difference note with an "F vs M" prefix, or null when the catalog has none. */
  dimorphismNote: string | null
  /** True when `groupId` is a `set_*` selection. */
  isSet: boolean
  /** "Fixed here: ..." for the 8 fixed units, else null. */
  fixedNote: string | null
}

/** Previous / next unit when walking a set (or a region's set-less units) in catalog order (§8.3). */
export interface UnitNeighbors {
  prev: string | null
  next: string | null
  /** 0-based position and length of the list walked. */
  index: number
  count: number
}

/** Everything the card / ArticulationController needs about one movement (§8.10 getMotions). */
export interface MotionInfo {
  movement: MovementRecord
  joint: JointRecord | null
  /** Pivots this movement drives directly. */
  pivotNodes: string[]
  /** Units carried by the joint (empty for macros: they act through companions). */
  movedGroupIds: string[]
}

/**
 * Typed, local-only lookup over the generated catalog (docs/architecture.md §2.9, §8.10).
 * No network, no JSON loading at runtime. Static class: safe to use from any module.
 *
 * Vocabulary: a *unit* is one selectable `grp_*` bone/group with a scene node (273); a *set* is a
 * `set_*` shortcut list of units without a node (27). The v1 "group" methods operate on units and
 * keep their names so existing scripts compile; selection IDs may be either kind.
 */
export class AnatomyCatalogService {
  private static regionsById: Map<string, AnatomyRegion> | null = null
  private static groupsById: Map<string, AnatomyGroup> | null = null
  private static groupsByRegion: Map<string, AnatomyGroup[]> | null = null
  private static setsById: Map<string, AnatomySet> | null = null
  private static setsByRegion: Map<string, AnatomySet[]> | null = null
  private static pivotsById: Map<string, PivotRecord> | null = null
  private static jointsById: Map<string, JointRecord> | null = null
  private static movementsById: Map<string, MovementRecord> | null = null
  private static jointByPivot: Map<string, JointRecord> | null = null
  private static unitsBySegment: Map<string, string[]> | null = null

  private static index(): void {
    if (this.groupsById) return
    this.regionsById = new Map()
    this.groupsById = new Map()
    this.groupsByRegion = new Map()
    this.setsById = new Map()
    this.setsByRegion = new Map()
    this.pivotsById = new Map()
    this.jointsById = new Map()
    this.movementsById = new Map()
    this.jointByPivot = new Map()
    this.unitsBySegment = new Map()
    const inRegion = (x: {regionId: string; alsoShownInRegionIds: string[]}, regionId: string) =>
      x.regionId === regionId || x.alsoShownInRegionIds.indexOf(regionId) >= 0
    for (const r of ANATOMY_CATALOG.regions) {
      this.regionsById.set(r.id, r)
      this.groupsByRegion.set(r.id, [])
      this.setsByRegion.set(r.id, [])
    }
    for (const g of ANATOMY_CATALOG.groups) {
      this.groupsById.set(g.groupId, g)
      const seg = this.unitsBySegment.get(g.segmentId) ?? []
      seg.push(g.groupId)
      this.unitsBySegment.set(g.segmentId, seg)
    }
    for (const s of ANATOMY_CATALOG.sets) this.setsById.set(s.setId, s)
    for (const p of ANATOMY_CATALOG.pivots) this.pivotsById.set(p.node, p)
    for (const j of ANATOMY_CATALOG.joints) {
      this.jointsById.set(j.jointId, j)
      for (const p of j.pivotNodes) this.jointByPivot.set(p, j)
    }
    for (const m of ANATOMY_CATALOG.movements) this.movementsById.set(m.movementId, m)
    // Membership: primary region OR listed in alsoShownInRegionIds (architecture §2.7).
    for (const r of ANATOMY_CATALOG.regions) {
      const list = this.groupsByRegion.get(r.id) as AnatomyGroup[]
      for (const g of ANATOMY_CATALOG.groups) if (inRegion(g, r.id)) list.push(g)
      const sets = this.setsByRegion.get(r.id) as AnatomySet[]
      for (const s of ANATOMY_CATALOG.sets) if (inRegion(s, r.id)) sets.push(s)
    }
  }

  // ---- Catalog -------------------------------------------------------------

  static getSchemaVersion(): string {
    return ANATOMY_CATALOG.schemaVersion
  }

  static getSkeletonInfo(sex: SexKey): SkeletonInfo | null {
    return ANATOMY_CATALOG.skeletons.find((s) => s.sex === sex) ?? null
  }

  /** Drive translation multiplier for one sex (§8.7 rule 4). */
  static getTranslationScale(sex: SexKey): number {
    return ANATOMY_CATALOG.translationScale[sex] ?? 1
  }

  // ---- Regions -------------------------------------------------------------

  /** All 9 regions in catalog order. */
  static getRegions(): AnatomyRegion[] {
    return ANATOMY_CATALOG.regions.slice()
  }

  static getRegion(regionId: string): AnatomyRegion | null {
    this.index()
    return this.regionsById!.get(regionId) ?? null
  }

  static getRegionShortLabel(regionId: string): string {
    return SHORT_REGION_LABELS[regionId] ?? this.getRegion(regionId)?.name.en ?? regionId
  }

  // ---- Units (v1 "groups") -------------------------------------------------

  /** All 273 selectable units, in catalog order. */
  static getGroups(): AnatomyGroup[] {
    return ANATOMY_CATALOG.groups.slice()
  }

  static getUnits(): AnatomyGroup[] {
    return this.getGroups()
  }

  static getGroupIds(): string[] {
    return ANATOMY_CATALOG.groups.map((g) => g.groupId)
  }

  static getUnitIds(): string[] {
    return this.getGroupIds()
  }

  static getUnitCount(): number {
    return ANATOMY_CATALOG.groups.length
  }

  /** A unit (`grp_*`) by ID; null for sets and unknown IDs. */
  static getGroup(groupId: string): AnatomyGroup | null {
    this.index()
    return this.groupsById!.get(groupId) ?? null
  }

  static getUnit(unitId: string): AnatomyGroup | null {
    return this.getGroup(unitId)
  }

  static hasGroup(groupId: string): boolean {
    return this.getGroup(groupId) !== null
  }

  static isUnitId(id: string): boolean {
    return this.hasGroup(id)
  }

  /** Scene node names equal unit IDs (architecture §4.4.1, §8.5). */
  static groupIdFromNodeName(nodeName: string): string | null {
    return this.hasGroup(nodeName) ? nodeName : null
  }

  /** Units of one access class (§8.3). */
  static getUnitIdsByAccess(access: AccessClass): string[] {
    return ANATOMY_CATALOG.groups.filter((g) => g.access === access).map((g) => g.groupId)
  }

  /**
   * Units shown when `regionId` is filtered: primary members plus units that list it in
   * `alsoShownInRegionIds` (e.g. sacrum appears in Spine; hip labrum and symphyses in Pelvis).
   */
  static getGroupsForRegion(regionId: string): AnatomyGroup[] {
    this.index()
    return (this.groupsByRegion!.get(regionId) ?? []).slice()
  }

  /** Alias matching the architecture API name. */
  static groupsForRegion(regionId: string): AnatomyGroup[] {
    return this.getGroupsForRegion(regionId)
  }

  /** Region membership for a unit or a set ID. */
  static isGroupInRegion(groupId: string, regionId: string): boolean {
    const g: {regionId: string; alsoShownInRegionIds: string[]} | null = this.getGroup(groupId) ?? this.getSet(groupId)
    if (!g) return false
    return g.regionId === regionId || g.alsoShownInRegionIds.indexOf(regionId) >= 0
  }

  static getAnchorCm(groupId: string, sex: SexKey): CatalogVec3 | null {
    const g = this.getGroup(groupId)
    if (g) return g.anchorCm[sex]
    // A set anchors on its first unit.
    const s = this.getSet(groupId)
    return s && s.unitIds.length > 0 ? (this.getGroup(s.unitIds[0])?.anchorCm[sex] ?? null) : null
  }

  static getCollidersCm(groupId: string, sex: SexKey): BoxCm[] {
    return this.getGroup(groupId)?.collidersCm[sex] ?? []
  }

  /** Units hidden while `unitId` is selected (§8.3). */
  static getRevealHides(unitId: string): string[] {
    return (this.getGroup(unitId)?.revealHides ?? []).slice()
  }

  // ---- Segments (§8.11 draw batching) --------------------------------------

  /** The 20 rigid draw segments, in first-appearance catalog order. */
  static getSegmentIds(): string[] {
    this.index()
    return Array.from(this.unitsBySegment!.keys())
  }

  static getSegmentUnitIds(segmentId: string): string[] {
    this.index()
    return (this.unitsBySegment!.get(segmentId) ?? []).slice()
  }

  static getSegmentOf(unitId: string): string | null {
    return this.getGroup(unitId)?.segmentId ?? null
  }

  // ---- Sets ----------------------------------------------------------------

  static getSets(): AnatomySet[] {
    return ANATOMY_CATALOG.sets.slice()
  }

  static getSet(setId: string): AnatomySet | null {
    this.index()
    return this.setsById!.get(setId) ?? null
  }

  static hasSet(setId: string): boolean {
    return this.getSet(setId) !== null
  }

  static isSetId(id: string): boolean {
    return this.hasSet(id)
  }

  /** True for any selectable ID: a unit or a set. */
  static isSelectableId(id: string): boolean {
    return this.hasGroup(id) || this.hasSet(id)
  }

  /** Sets shown in a region (primary + alsoShownInRegionIds), in catalog order. */
  static getSetsForRegion(regionId: string): AnatomySet[] {
    this.index()
    return (this.setsByRegion!.get(regionId) ?? []).slice()
  }

  /** The set a unit belongs to, or null. */
  static getSetOf(unitId: string): AnatomySet | null {
    const g = this.getGroup(unitId)
    return g && g.setId ? this.getSet(g.setId) : null
  }

  /** Units behind a selection ID: [unit] for a unit, the set's units for a set, [] when unknown. */
  static unitIdsOf(id: string): string[] {
    if (this.hasGroup(id)) return [id]
    return (this.getSet(id)?.unitIds ?? []).slice()
  }

  /**
   * Prev / next unit for the card arrows (§8.3 path 3): within the unit's set in catalog order, or
   * within its region's set-less units. Wraps around; both null when the list has one unit.
   */
  static neighbors(unitId: string): UnitNeighbors {
    const g = this.getGroup(unitId)
    if (!g) return {prev: null, next: null, index: -1, count: 0}
    const list = g.setId
      ? (this.getSet(g.setId)?.unitIds ?? [unitId])
      : (this.getRegion(g.regionId)?.groupIds ?? [unitId]).filter((id) => this.getGroup(id)?.setId === null)
    const i = list.indexOf(unitId)
    if (i < 0 || list.length < 2) return {prev: null, next: null, index: Math.max(0, i), count: list.length}
    return {prev: list[(i - 1 + list.length) % list.length], next: list[(i + 1) % list.length], index: i, count: list.length}
  }

  // ---- Pivots, joints and movements -----------------------------------------

  static getPivots(): PivotRecord[] {
    return ANATOMY_CATALOG.pivots.slice()
  }

  static getPivotNodes(): string[] {
    return ANATOMY_CATALOG.pivots.map((p) => p.node)
  }

  static getPivotCount(): number {
    return ANATOMY_CATALOG.pivots.length
  }

  static getPivot(node: string): PivotRecord | null {
    this.index()
    return this.pivotsById!.get(node) ?? null
  }

  static isPivotNode(name: string): boolean {
    return this.getPivot(name) !== null
  }

  static getJoints(): JointRecord[] {
    return ANATOMY_CATALOG.joints.slice()
  }

  static getJoint(jointId: string): JointRecord | null {
    this.index()
    return this.jointsById!.get(jointId) ?? null
  }

  /** The single joint that drives a pivot (§8.10: each pivot belongs to one joint). */
  static getJointForPivot(pivotNode: string): JointRecord | null {
    this.index()
    return this.jointByPivot!.get(pivotNode) ?? null
  }

  /** The joint that moves a unit, or null for the 8 fixed units. */
  static getJointForGroup(unitId: string): JointRecord | null {
    const g = this.getGroup(unitId)
    return g && g.jointId ? this.getJoint(g.jointId) : null
  }

  /** All 51 movement records (49 joint movements + 2 hand macros). */
  static getMovements(): MovementRecord[] {
    return ANATOMY_CATALOG.movements.slice()
  }

  static getMovement(movementId: string): MovementRecord | null {
    this.index()
    return this.movementsById!.get(movementId) ?? null
  }

  /** Movement IDs offered for a unit or a set (empty for fixed units). */
  static getMovementIdsFor(id: string): string[] {
    const g = this.getGroup(id)
    if (g) return g.movementIds.slice()
    return (this.getSet(id)?.movementIds ?? []).slice()
  }

  static getMovementsFor(id: string): MovementRecord[] {
    const out: MovementRecord[] = []
    for (const m of this.getMovementIdsFor(id)) {
      const rec = this.getMovement(m)
      if (rec) out.push(rec)
    }
    return out
  }

  /** §8.10: joint EN/ES, type, axes, range, default, speed, pivots and carried units per movement. */
  static getMotions(id: string): MotionInfo[] {
    return this.getMovementsFor(id).map((movement) => {
      const joint = movement.jointId ? this.getJoint(movement.jointId) : null
      const pivotNodes: string[] = []
      for (const d of movement.drives) if (pivotNodes.indexOf(d.pivotNode) < 0) pivotNodes.push(d.pivotNode)
      return {movement, joint, pivotNodes, movedGroupIds: joint ? joint.movedGroupIds.slice() : []}
    })
  }

  static isFixedUnit(unitId: string): boolean {
    return this.getGroup(unitId)?.motionRole === "fixed"
  }

  // ---- Card text -----------------------------------------------------------

  private static selectable(id: string): {
    name: LocalizedText
    description: LocalizedText
    laterality: string
    regionId: string
    dimorphismNote?: LocalizedText
  } | null {
    return this.getGroup(id) ?? this.getSet(id)
  }

  /**
   * English card title, e.g. "Hip Bone · Left". The catalog names already carry the side; the
   * suffix is only appended for left/right entries whose name lacks it.
   */
  static formatCardTitle(groupId: string): string {
    const g = this.selectable(groupId)
    if (!g) return groupId
    const side = SIDE_EN[g.laterality]
    if (side && g.name.en.indexOf(`· ${side}`) < 0) return `${g.name.en} · ${side}`
    return g.name.en
  }

  /** Spanish subtitle exactly as the catalog states it (gender/number agreement), e.g. "Coxal izquierdo". */
  static formatCardSubtitle(groupId: string): string {
    return this.selectable(groupId)?.name.es ?? ""
  }

  static getCardContent(groupId: string): CardContent | null {
    const g = this.selectable(groupId)
    if (!g) return null
    const region = this.getRegion(g.regionId)
    const unit = this.getGroup(groupId)
    return {
      groupId,
      title: this.formatCardTitle(groupId),
      subtitle: this.formatCardSubtitle(groupId),
      regionBadge: region ? `${region.name.en.toUpperCase()} · ${region.name.es}` : g.regionId,
      description: g.description.en,
      // ♀/♂ glyphs are not guaranteed in the default font: use the brief's "F vs M" fallback.
      dimorphismNote: g.dimorphismNote ? `F vs M · ${g.dimorphismNote.en}` : null,
      isSet: unit === null,
      fixedNote: unit?.fixedNote ? unit.fixedNote.en : null
    }
  }

  static getAttributionLine(): string {
    return "Meshes: Z-Anatomy / BodyParts3D, CC BY-SA 4.0. Female skeleton: morphological adaptation."
  }
}
