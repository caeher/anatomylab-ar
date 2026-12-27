import {ExperienceStateMachine, StateChange} from "../App/ExperienceStateMachine"
import {ExperienceContext, MODE_LABELS, SkeletonMode} from "../App/ExperienceTypes"
import {AnatomyCatalogService} from "../Data/AnatomyCatalogService"
import {SexKey} from "../Data/AnatomyCatalogTypes"

const SIDE_BY_SIDE_OFFSET_CM = 37.5

interface SkeletonMetrics {
  heightCm: number
  floorYcm: number
}

/** The 273 unit visuals and 137 pivots of one skeleton, indexed once from the v2 GLB hierarchy. */
interface SkeletonUnits {
  visuals: RenderMeshVisual[]
  unitCount: number
  pivotCount: number
}

/**
 * Shows/hides and positions the two 1:1 skeletons under the floor anchor
 * (docs/architecture.md §2.6, §8.11).
 *
 * Hidden skeletons are DISABLED (`SceneObject.enabled = false`): no draw calls, no colliders,
 * no interaction. Mode switches never instantiate or destroy anything.
 *
 * Height and floor contact are measured from the rest-pose bounds of all 273 unit meshes (mesh AABB
 * corners through each unit's world transform). The measure does not depend on which visuals are
 * enabled, so draw batching (§8.11) and region isolate cannot falsify it. It only runs at rest: a
 * raised arm or a flexed foot would falsify it (§8.11), so while posed the last rest value is kept.
 */
@component
export class SkeletonManager extends BaseScriptComponent {
  @input
  @hint("Wrapper node Skeleton_Male_Root (not the GLB's inner root)")
  maleRoot: SceneObject

  @input
  @hint("Wrapper node Skeleton_Female_Root (not the GLB's inner root)")
  femaleRoot: SceneObject

  @input
  @hint("Floor anchor both skeletons hang from; used to measure floor offset")
  floorAnchor: SceneObject

  private mode: SkeletonMode = "side_by_side"
  private placed = false
  private metrics: {male: SkeletonMetrics | null; female: SkeletonMetrics | null} = {male: null, female: null}
  private units: {male: SkeletonUnits | null; female: SkeletonUnits | null} = {male: null, female: null}
  private unsubscribe: (() => void) | null = null
  /** Set by the articulation layer (B4): measurements only run while this returns true. */
  private restPose: () => boolean = () => true
  /** Root/anchor world placement at the last measure: skip re-measuring when nothing moved. */
  private measuredKey: {male: string; female: string} = {male: "", female: ""}

  onAwake(): void {
    if (!this.maleRoot || !this.femaleRoot || !this.floorAnchor) {
      print("[SkeletonManager] ERROR: maleRoot, femaleRoot and floorAnchor inputs are required")
    }
    this.createEvent("OnDestroyEvent").bind(() => this.unsubscribe?.())
  }

  /** Called once by AppBootstrap. Indexes and measures the rest pose, then applies the current state. */
  init(stateMachine: ExperienceStateMachine): void {
    this.units.male = this.indexUnits(this.maleRoot)
    this.units.female = this.indexUnits(this.femaleRoot)
    this.measure("male")
    this.measure("female")
    const total = AnatomyCatalogService.getUnitCount()
    const pivots = AnatomyCatalogService.getPivotCount()
    for (const sex of ["male", "female"] as SexKey[]) {
      const u = this.units[sex]
      const m = this.metrics[sex]
      const expected = AnatomyCatalogService.getSkeletonInfo(sex)?.heightCm ?? 0
      print(
        `[SkeletonManager] ${sex}: units=${u?.unitCount ?? 0}/${total} pivots=${u?.pivotCount ?? 0}/${pivots} ` +
          `height=${this.fmt(m?.heightCm)} cm (catalog ${expected.toFixed(2)}) floorY=${this.fmt(m?.floorYcm)} cm`
      )
    }
    this.unsubscribe?.()
    this.unsubscribe = stateMachine.onChange((change: StateChange) => this.applyContext(change.context))
    this.applyContext(stateMachine.getContext())
  }

  // ---- Public API ----------------------------------------------------------

  /**
   * side_by_side: both enabled, male x=-37.5 (user's left), female x=+37.5 (user's right).
   * male / female: the chosen skeleton centered at x=0, the other disabled.
   * Before placement both stay disabled; the mode is remembered and applied on placement.
   */
  setMode(mode: SkeletonMode): void {
    this.mode = mode
    if (!this.placed) {
      this.setRootActive(this.maleRoot, false)
      this.setRootActive(this.femaleRoot, false)
      return
    }
    switch (mode) {
      case "side_by_side":
        this.placeRoot(this.maleRoot, -SIDE_BY_SIDE_OFFSET_CM)
        this.placeRoot(this.femaleRoot, SIDE_BY_SIDE_OFFSET_CM)
        this.setRootActive(this.maleRoot, true)
        this.setRootActive(this.femaleRoot, true)
        break
      case "male":
        this.placeRoot(this.maleRoot, 0)
        this.setRootActive(this.femaleRoot, false)
        this.setRootActive(this.maleRoot, true)
        break
      case "female":
        this.placeRoot(this.femaleRoot, 0)
        this.setRootActive(this.maleRoot, false)
        this.setRootActive(this.femaleRoot, true)
        break
    }
    this.measureActive()
  }

  getMode(): SkeletonMode {
    return this.mode
  }

  /** B4 hook: the articulation layer reports whether both skeletons are in the rest pose. */
  setRestPosePredicate(isAtRest: () => boolean): void {
    this.restPose = isAtRest
  }

  /** Names of the skeleton wrapper roots currently enabled in the hierarchy. */
  getActiveRoots(): string[] {
    const active: string[] = []
    if (this.maleRoot && this.maleRoot.isEnabledInHierarchy) active.push(this.maleRoot.name)
    if (this.femaleRoot && this.femaleRoot.isEnabledInHierarchy) active.push(this.femaleRoot.name)
    return active
  }

  /** Heights from the rest-pose mesh bounds (cm). Last measured value when a skeleton is hidden. */
  getHeightsCm(): {male: number; female: number} {
    this.measureActive()
    return {male: this.metrics.male?.heightCm ?? 0, female: this.metrics.female?.heightCm ?? 0}
  }

  /** Lowest mesh point relative to the anchor (cm); 0 means resting on the floor. */
  getFloorYcm(): {male: number; female: number} {
    this.measureActive()
    return {male: this.metrics.male?.floorYcm ?? 0, female: this.metrics.female?.floorYcm ?? 0}
  }

  getRootLocalX(): {male: number; female: number} {
    return {
      male: this.maleRoot ? this.maleRoot.getTransform().getLocalPosition().x : 0,
      female: this.femaleRoot ? this.femaleRoot.getTransform().getLocalPosition().x : 0
    }
  }

  /** Units and pivots found under each wrapper (273 / 137 each with the v2 GLBs). */
  getIndexedCounts(): {male: {units: number; pivots: number}; female: {units: number; pivots: number}} {
    return {
      male: {units: this.units.male?.unitCount ?? 0, pivots: this.units.male?.pivotCount ?? 0},
      female: {units: this.units.female?.unitCount ?? 0, pivots: this.units.female?.pivotCount ?? 0}
    }
  }

  // ---- Internals -----------------------------------------------------------

  private applyContext(ctx: Readonly<ExperienceContext>): void {
    const wasPlaced = this.placed
    const prevMode = this.mode
    this.placed = ctx.placed
    this.setMode(ctx.mode)
    if (wasPlaced !== this.placed || prevMode !== this.mode) {
      print(
        `[SkeletonManager] ${this.placed ? MODE_LABELS[this.mode] : "hidden (placing)"}; ` +
          `active=[${this.getActiveRoots().join(", ")}]`
      )
    }
  }

  private placeRoot(root: SceneObject, x: number): void {
    if (!root) return
    const t = root.getTransform()
    const p = t.getLocalPosition()
    t.setLocalPosition(new vec3(x, p.y, p.z))
  }

  private setRootActive(root: SceneObject, active: boolean): void {
    if (root && root.enabled !== active) root.enabled = active
  }

  /** Collects the visual of every catalog unit node and counts catalog pivots under `root`. */
  private indexUnits(root: SceneObject): SkeletonUnits | null {
    if (!root) return null
    const visuals: RenderMeshVisual[] = []
    const seen = new Set<string>()
    let pivotCount = 0
    const walk = (o: SceneObject) => {
      const name = o.name
      if (AnatomyCatalogService.hasGroup(name)) {
        if (!seen.has(name)) {
          seen.add(name)
          for (const v of o.getComponents("Component.RenderMeshVisual") as RenderMeshVisual[]) visuals.push(v)
        }
        return // units are leaves; their children are runtime collider hosts
      }
      if (AnatomyCatalogService.isPivotNode(name)) pivotCount++
      for (let i = 0; i < o.getChildrenCount(); i++) walk(o.getChild(i))
    }
    walk(root)
    return {visuals, unitCount: seen.size, pivotCount}
  }

  private measureActive(): void {
    if (this.maleRoot?.isEnabledInHierarchy) this.measure("male")
    if (this.femaleRoot?.isEnabledInHierarchy) this.measure("female")
  }

  private measure(which: SexKey): void {
    const units = this.units[which]
    if (!units || units.visuals.length === 0 || !this.floorAnchor || !this.restPose()) return
    const root = which === "male" ? this.maleRoot : this.femaleRoot
    const key = `${this.placementKey(root)}|${this.placementKey(this.floorAnchor)}`
    if (this.metrics[which] && this.measuredKey[which] === key) return
    let minY = Number.POSITIVE_INFINITY
    let maxY = Number.NEGATIVE_INFINITY
    for (const v of units.visuals) {
      const mesh = v.mesh
      if (!mesh) continue
      const lo = mesh.aabbMin
      const hi = mesh.aabbMax
      const m = v.getSceneObject().getTransform().getWorldTransform()
      for (let c = 0; c < 8; c++) {
        const p = m.multiplyPoint(new vec3(c & 1 ? hi.x : lo.x, c & 2 ? hi.y : lo.y, c & 4 ? hi.z : lo.z))
        if (p.y < minY) minY = p.y
        if (p.y > maxY) maxY = p.y
      }
    }
    if (!isFinite(minY) || !isFinite(maxY)) return
    // The anchor is only ever yawed, never pitched/rolled or scaled, so world Y differences are cm above it.
    const anchorY = this.floorAnchor.getTransform().getWorldPosition().y
    this.metrics[which] = {heightCm: maxY - minY, floorYcm: minY - anchorY}
    this.measuredKey[which] = key
  }

  private placementKey(o: SceneObject): string {
    const t = o.getTransform()
    const p = t.getWorldPosition()
    const r = t.getWorldRotation()
    const s = t.getWorldScale()
    return [p.x, p.y, p.z, r.x, r.y, r.z, r.w, s.x, s.y, s.z].map((v) => v.toFixed(4)).join(",")
  }

  private fmt(n: number | undefined): string {
    return n === undefined ? "n/a" : n.toFixed(2)
  }
}
