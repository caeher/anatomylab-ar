import {ANATOMY_CATALOG} from "./AnatomyCatalogGenerated"
import {AnatomyGroup, AnatomyRegion, BoxCm, CatalogVec3, SexKey} from "./AnatomyCatalogTypes"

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

/** Text shown on the single info card for one group. */
export interface CardContent {
  groupId: string
  title: string
  subtitle: string
  regionBadge: string
  description: string
  /** Sex-difference note with an "F vs M" prefix, or null when the catalog has none. */
  dimorphismNote: string | null
}

/**
 * Typed, local-only lookup over the generated catalog (docs/architecture.md §2.9).
 * No network, no JSON loading at runtime. Static class: safe to use from any module.
 */
export class AnatomyCatalogService {
  private static regionsById: Map<string, AnatomyRegion> | null = null
  private static groupsById: Map<string, AnatomyGroup> | null = null
  private static groupsByRegion: Map<string, AnatomyGroup[]> | null = null

  private static index(): void {
    if (this.groupsById) return
    this.regionsById = new Map()
    this.groupsById = new Map()
    this.groupsByRegion = new Map()
    for (const r of ANATOMY_CATALOG.regions) {
      this.regionsById.set(r.id, r)
      this.groupsByRegion.set(r.id, [])
    }
    for (const g of ANATOMY_CATALOG.groups) {
      this.groupsById.set(g.groupId, g)
    }
    // Membership: primary region OR listed in alsoShownInRegionIds (architecture §2.7).
    for (const r of ANATOMY_CATALOG.regions) {
      const list = this.groupsByRegion.get(r.id) as AnatomyGroup[]
      for (const g of ANATOMY_CATALOG.groups) {
        if (g.regionId === r.id || g.alsoShownInRegionIds.indexOf(r.id) >= 0) list.push(g)
      }
    }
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

  // ---- Groups --------------------------------------------------------------

  /** All 40 selectable groups. */
  static getGroups(): AnatomyGroup[] {
    return ANATOMY_CATALOG.groups.slice()
  }

  static getGroupIds(): string[] {
    return ANATOMY_CATALOG.groups.map((g) => g.groupId)
  }

  static getGroup(groupId: string): AnatomyGroup | null {
    this.index()
    return this.groupsById!.get(groupId) ?? null
  }

  static hasGroup(groupId: string): boolean {
    return this.getGroup(groupId) !== null
  }

  /** Scene node names equal group IDs (architecture §4.4.1). */
  static groupIdFromNodeName(nodeName: string): string | null {
    return this.hasGroup(nodeName) ? nodeName : null
  }

  /**
   * Groups shown when `regionId` is filtered: primary members plus groups that list it in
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

  static isGroupInRegion(groupId: string, regionId: string): boolean {
    const g = this.getGroup(groupId)
    if (!g) return false
    return g.regionId === regionId || g.alsoShownInRegionIds.indexOf(regionId) >= 0
  }

  static getAnchorCm(groupId: string, sex: SexKey): CatalogVec3 | null {
    return this.getGroup(groupId)?.anchorCm[sex] ?? null
  }

  static getCollidersCm(groupId: string, sex: SexKey): BoxCm[] {
    return this.getGroup(groupId)?.collidersCm[sex] ?? []
  }

  // ---- Card text -----------------------------------------------------------

  /**
   * English card title, e.g. "Hip Bone · Left". The catalog names already carry the side; the
   * suffix is only appended for left/right groups whose name lacks it.
   */
  static formatCardTitle(groupId: string): string {
    const g = this.getGroup(groupId)
    if (!g) return groupId
    const side = SIDE_EN[g.laterality]
    if (side && g.name.en.indexOf(`· ${side}`) < 0) return `${g.name.en} · ${side}`
    return g.name.en
  }

  /** Spanish subtitle exactly as the catalog states it (gender/number agreement), e.g. "Coxal izquierdo". */
  static formatCardSubtitle(groupId: string): string {
    return this.getGroup(groupId)?.name.es ?? ""
  }

  static getCardContent(groupId: string): CardContent | null {
    const g = this.getGroup(groupId)
    if (!g) return null
    const region = this.getRegion(g.regionId)
    return {
      groupId,
      title: this.formatCardTitle(groupId),
      subtitle: this.formatCardSubtitle(groupId),
      regionBadge: region ? `${region.name.en.toUpperCase()} · ${region.name.es}` : g.regionId,
      description: g.description.en,
      // ♀/♂ glyphs are not guaranteed in the default font: use the brief's "F vs M" fallback.
      dimorphismNote: g.dimorphismNote ? `F vs M · ${g.dimorphismNote.en}` : null
    }
  }

  static getAttributionLine(): string {
    return "Meshes: Z-Anatomy / BodyParts3D, CC BY-SA 4.0. Female skeleton: morphological adaptation."
  }
}
