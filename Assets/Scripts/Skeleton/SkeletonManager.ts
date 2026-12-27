import {ExperienceStateMachine, StateChange} from "../App/ExperienceStateMachine"
import {ExperienceContext, MODE_LABELS, SkeletonMode} from "../App/ExperienceTypes"

const SIDE_BY_SIDE_OFFSET_CM = 37.5

interface SkeletonMetrics {
  heightCm: number
  floorYcm: number
}

/**
 * Shows/hides and positions the two 1:1 skeletons under the floor anchor
 * (docs/architecture.md §2.6).
 *
 * Hidden skeletons are DISABLED (`SceneObject.enabled = false`): no draw calls, no colliders,
 * no interaction. Mode switches never instantiate or destroy anything.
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
  private unsubscribe: (() => void) | null = null
  /** Total RenderMeshVisual count per skeleton, cached at the first (fully enabled) measurement. */
  private visualTotals: {male: number; female: number} = {male: 0, female: 0}

  onAwake(): void {
    if (!this.maleRoot || !this.femaleRoot || !this.floorAnchor) {
      print("[SkeletonManager] ERROR: maleRoot, femaleRoot and floorAnchor inputs are required")
    }
    this.createEvent("OnDestroyEvent").bind(() => this.unsubscribe?.())
  }

  /** Called once by AppBootstrap. Measures real mesh bounds, then applies the current state. */
  init(stateMachine: ExperienceStateMachine): void {
    // Measure while both are still enabled from the authored scene (world bounds need enabled visuals).
    this.measure("male")
    this.measure("female")
    print(
      `[SkeletonManager] measured heights: male=${this.fmt(this.metrics.male?.heightCm)} cm, ` +
        `female=${this.fmt(this.metrics.female?.heightCm)} cm`
    )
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

  /** Names of the skeleton wrapper roots currently enabled in the hierarchy. */
  getActiveRoots(): string[] {
    const active: string[] = []
    if (this.maleRoot && this.maleRoot.isEnabledInHierarchy) active.push(this.maleRoot.name)
    if (this.femaleRoot && this.femaleRoot.isEnabledInHierarchy) active.push(this.femaleRoot.name)
    return active
  }

  /** Heights from real mesh world bounds (cm). Last measured value when a skeleton is hidden. */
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

  private measureActive(): void {
    if (this.maleRoot?.isEnabledInHierarchy) this.measure("male")
    if (this.femaleRoot?.isEnabledInHierarchy) this.measure("female")
  }

  private measure(which: "male" | "female"): void {
    const root = which === "male" ? this.maleRoot : this.femaleRoot
    if (!root || !this.floorAnchor) return
    const visuals = root.getComponentsInDescendants("Component.RenderMeshVisual", true, true)
    if (visuals.length === 0) return
    // Region isolate disables groups: only measure the full skeleton, otherwise keep the last value.
    if (this.visualTotals[which] === 0) {
      this.visualTotals[which] = root.getComponentsInDescendants("Component.RenderMeshVisual", false, true).length
    }
    if (visuals.length < this.visualTotals[which]) return
    let minY = Number.POSITIVE_INFINITY
    let maxY = Number.NEGATIVE_INFINITY
    for (const v of visuals) {
      const lo = v.worldAabbMin()
      const hi = v.worldAabbMax()
      if (lo.y < minY) minY = lo.y
      if (hi.y > maxY) maxY = hi.y
    }
    if (!isFinite(minY) || !isFinite(maxY)) return
    // The anchor is only ever yawed, never pitched/rolled or scaled, so world Y differences are cm above it.
    const anchorY = this.floorAnchor.getTransform().getWorldPosition().y
    this.metrics[which] = {heightCm: maxY - minY, floorYcm: minY - anchorY}
  }

  private fmt(n: number | undefined): string {
    return n === undefined ? "n/a" : n.toFixed(1)
  }
}
