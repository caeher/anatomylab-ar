import {Interactable} from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import {ExperienceStateMachine, StateChange} from "../App/ExperienceStateMachine"
import {ExperienceContext, FilterStyle} from "../App/ExperienceTypes"
import {AnatomyCatalogService} from "../Data/AnatomyCatalogService"
import {AccessClass, SexKey} from "../Data/AnatomyCatalogTypes"
import {BatcherStats, SkeletonBatcher, UnitLook} from "./SkeletonBatcher"

/** Appearance of one unit node (architecture §2.7). */
type GroupLook = UnitLook

/** One `grp_*` unit node on one skeleton, with its visual and its box colliders. */
interface GroupNode {
  groupId: string
  sex: SexKey
  access: AccessClass
  root: SceneObject
  node: SceneObject
  /** Every RenderMeshVisual of the unit (v2: exactly one, on the leaf node). */
  visuals: RenderMeshVisual[]
  /** Child of the unit node at the first collider centre: carries the Interactable. */
  hit: SceneObject | null
  colliders: ColliderComponent[]
  interactable: Interactable | null
  /** Card anchor in the unit node's local space, so it follows the bone when a pivot moves. */
  anchorLocal: vec3 | null
  look: GroupLook | null
  shown: boolean
  interactive: boolean
}

/** Per-skeleton index of the v2 GLB hierarchy. */
interface SkeletonIndex {
  sex: SexKey
  root: SceneObject
  /** The GLB's inner root (common ancestor of every unit): the rest-pose vertex frame. */
  frame: SceneObject | null
  pivots: Map<string, SceneObject>
  missingUnitIds: string[]
  missingPivots: string[]
  /** `grp_*` / `pivot_*` scene nodes the catalog does not know. */
  unknownNodes: string[]
  batcher: SkeletonBatcher | null
}

/** §8.3: collider boxes are fitted to the bone with a 1.2 cm minimum side. */
const COLLIDER_MIN_CM = 1.2
/**
 * Interactable creation costs ~2 ms each in Preview (542 = ~1.3 s). `direct` units get theirs at init;
 * the rest are created over several frames within this budget while the skeletons are still hidden in
 * PLACING, and whatever is left is created at once when placement is confirmed (B2).
 */
const INTERACTABLE_BUDGET_MS = 8
const ACCESS_PRIORITY: Record<string, number> = {direct: 0, near: 1, list: 2}

/**
 * Region filtering + linked selection over the 271 v2 units (docs/architecture.md §2.7, §8.3, §8.11).
 *
 * - Indexes the 271 `grp_*` unit nodes and the 137 `pivot_*` nodes under both skeleton wrappers
 *   (Skeleton_Male_Root / Skeleton_Female_Root). Units are leaves nested at any depth below pivots.
 * - Gives each unit its catalog box colliders (1-4 boxes, >= 1.2 cm per side, never mesh colliders)
 *   under a `<unitId>_hit` child of the unit node — so they follow the bone when a pivot moves —
 *   plus one InteractionKit Interactable on that child, so pinch/click selects the unit.
 * - Active filter (B2): only units that are shown, inside the region filter and reachable keep their
 *   Interactable and colliders enabled. `list` units (§8.3: hidden or tiny) are pickable only while
 *   their region is isolated; the Bones list (B3) is their guaranteed path.
 * - Replaces the import-only GLB materials with three shared, opaque, unlit materials
 *   (Normal / Dim / Selected) and hands drawing to a SkeletonBatcher per skeleton (§8.11), which
 *   merges each segment's units into at most two batches.
 * - Region filter: `dim` dims non-members and disables their colliders; `isolate` disables
 *   non-member unit nodes entirely (never `pivot_*` nodes, which would hide whole limbs).
 * - Selection is by unit ID or set ID (`set_*` highlights all its units): in Side-by-Side both
 *   skeletons' nodes highlight.
 *
 * Reacts to the state machine only; never calls other controllers.
 */
@component
export class RegionAndSelectionController extends BaseScriptComponent {
  @input
  @hint("Wrapper node Skeleton_Male_Root")
  maleRoot: SceneObject

  @input
  @hint("Wrapper node Skeleton_Female_Root")
  femaleRoot: SceneObject

  @input
  @hint("Mat_Lens_Normal: unlit vertex color x 0.85")
  normalMaterial: Material

  @input
  @hint("Mat_Lens_Dim: unlit vertex color x 0.22 (opaque)")
  dimMaterial: Material

  @input
  @hint("Mat_Lens_Selected: unlit vertex color x cyan (0.55, 0.95, 1.0)")
  selectedMaterial: Material

  @input
  @hint("Merge each segment's units into shared draw batches (architecture §8.11)")
  batchDrawing: boolean = true

  @input
  @hint("Draw collider boxes (debug)")
  debugColliders: boolean = false

  private stateMachine: ExperienceStateMachine | null = null
  private unsubscribe: (() => void) | null = null
  private nodes: GroupNode[] = []
  private nodesByGroup = new Map<string, GroupNode[]>()
  private skeletons: {male: SkeletonIndex | null; female: SkeletonIndex | null} = {male: null, female: null}
  private lastPickedSex: SexKey | null = null
  /** Units hidden right now so an occluded selected unit can be seen (§8.3 `revealHides`). */
  private revealHidden: string[] = []
  private initialized = false
  /** Seconds spent creating collider hosts/colliders vs Interactables at init (B2 diagnostics). */
  private buildCost = {colliders: 0, interactables: 0}
  /** Units still waiting for their Interactable (direct first, then near, then list). */
  private interactableQueue: GroupNode[] = []
  private interactableFrames = 0
  private interactableEvent: SceneEvent | null = null
  /** One-shot frame-time probes (B2): while the queue fills, and once all Interactables exist. */
  private frameProbe: {label: string; frames: number; sum: number; max: number} | null = null

  onAwake(): void {
    this.createEvent("OnDestroyEvent").bind(() => this.unsubscribe?.())
  }

  /** Called once by AppBootstrap from its OnStartEvent (IK listeners must bind at/after OnStart). */
  init(stateMachine: ExperienceStateMachine): void {
    if (!this.maleRoot || !this.femaleRoot || !this.normalMaterial || !this.dimMaterial || !this.selectedMaterial) {
      print("[RegionAndSelection] ERROR: maleRoot, femaleRoot and the three materials are required")
      return
    }
    this.stateMachine = stateMachine
    if (!this.initialized) {
      const t0 = getRealTimeNanos() * 1e-9
      this.skeletons.male = this.indexRoot(this.maleRoot, "male")
      this.skeletons.female = this.indexRoot(this.femaleRoot, "female")
      for (const n of this.nodes) this.makeSelectable(n)
      this.queueInteractables()
      const t1 = getRealTimeNanos() * 1e-9
      if (this.batchDrawing) {
        this.buildBatcher(this.skeletons.male)
        this.buildBatcher(this.skeletons.female)
      }
      const t2 = getRealTimeNanos() * 1e-9
      this.initialized = true
      this.reportIndex(t1 - t0, t2 - t1)
    }
    stateMachine.setGroupVisibilityPredicate((groupId, regionId) =>
      AnatomyCatalogService.isGroupInRegion(groupId, regionId)
    )
    this.unsubscribe?.()
    this.unsubscribe = stateMachine.onChange((change: StateChange) => this.apply(change.context))
    this.apply(stateMachine.getContext())
    this.reportDraws("initial")
  }

  // ---- Queries (read-only; used by the presenter and LEAF snapshot) ---------------

  /** Names of enabled unit nodes currently showing the Selected material (per active skeleton). */
  getHighlightedNodes(): string[] {
    return this.highlighted().map((n) => n.node.name)
  }

  /** Same as getHighlightedNodes, qualified by skeleton root, e.g. "Skeleton_Female_Root/grp_pelvis_hip_L". */
  getHighlightedNodePaths(): string[] {
    return this.highlighted().map((n) => `${n.root.name}/${n.node.name}`)
  }

  /** Unit IDs whose node is enabled in the hierarchy on any active skeleton. */
  getActiveGroupIds(): string[] {
    return this.uniqueIds(this.nodes.filter((n) => n.node.isEnabledInHierarchy))
  }

  /** Unit IDs that are both visible and pickable on any active skeleton. */
  getInteractiveGroupIds(): string[] {
    return this.uniqueIds(this.nodes.filter((n) => n.node.isEnabledInHierarchy && n.interactive))
  }

  /** Units indexed per skeleton (271 each when the v2 GLBs are in the scene). */
  getIndexedNodeCount(): {male: number; female: number} {
    return {
      male: this.nodes.filter((n) => n.sex === "male").length,
      female: this.nodes.filter((n) => n.sex === "female").length
    }
  }

  /** `pivot_*` nodes indexed per skeleton (137 each). */
  getIndexedPivotCount(): {male: number; female: number} {
    return {male: this.skeletons.male?.pivots.size ?? 0, female: this.skeletons.female?.pivots.size ?? 0}
  }

  /** Catalog unit IDs missing on either skeleton (empty when coverage is complete). */
  getMissingUnitIds(): string[] {
    const out: string[] = []
    for (const s of [this.skeletons.male, this.skeletons.female]) {
      if (s) for (const id of s.missingUnitIds) if (out.indexOf(id) < 0) out.push(id)
    }
    return out
  }

  /** Draw calls the skeleton meshes cost right now (batches + per-unit draws), per skeleton. */
  getActiveDrawCalls(): {male: number; female: number} {
    return {male: this.drawCallsOf(this.skeletons.male), female: this.drawCallsOf(this.skeletons.female)}
  }

  getBatcherStats(sex: SexKey): BatcherStats | null {
    return this.skeletons[sex]?.batcher?.getStats() ?? null
  }

  /** Skeleton the user last picked a unit on (null when selection came from elsewhere). */
  getLastPickedSex(): SexKey | null {
    return this.lastPickedSex
  }

  /** The scene node of a unit (or of a set's first unit) on one skeleton. */
  getGroupNode(groupId: string, sex: SexKey): SceneObject | null {
    const n = this.nodeFor(groupId, sex)
    return n ? n.node : null
  }

  /** The pinch/click target of a unit (holds its Interactable; positioned on the bone). */
  getGroupHitTarget(groupId: string, sex: SexKey): SceneObject | null {
    const n = this.nodeFor(groupId, sex)
    return n ? n.hit : null
  }

  /** A `pivot_*` node on one skeleton (for the articulation layer and diagnostics). */
  getPivotNode(pivotNode: string, sex: SexKey): SceneObject | null {
    return this.skeletons[sex]?.pivots.get(pivotNode) ?? null
  }

  /** B4: per segment, the pivots inside it (a move of one of them requires per-unit drawing). */
  getSegmentInnerPivots(sex: SexKey): Map<string, string[]> {
    return this.skeletons[sex]?.batcher?.getSegmentInnerPivots() ?? new Map()
  }

  /**
   * B4: draws exactly `segmentIds` per unit on one skeleton (every other segment batched again) and
   * applies the change at once. No-op without a batcher.
   */
  setUnbatchedSegments(sex: SexKey, segmentIds: ReadonlyArray<string>): void {
    const batcher = this.skeletons[sex]?.batcher
    if (!batcher) return
    const want = new Set(segmentIds)
    for (const seg of AnatomyCatalogService.getSegmentIds()) batcher.setSegmentUnbatched(seg, want.has(seg))
    batcher.flush()
  }

  getUnbatchedSegments(sex: SexKey): string[] {
    return this.skeletons[sex]?.batcher?.getUnbatchedSegments() ?? []
  }

  /** Units temporarily hidden to reveal the selected one (§8.3). */
  getRevealHiddenIds(): string[] {
    return this.revealHidden.slice()
  }

  getSkeletonRoot(sex: SexKey): SceneObject {
    return sex === "male" ? this.maleRoot : this.femaleRoot
  }

  /**
   * World position of the card anchor of a unit (or a set's first unit) on the given skeleton.
   * Computed from an anchor fixed to the unit node, so it follows the bone when a pivot moves (§8.11).
   */
  getAnchorWorld(groupId: string, sex: SexKey): vec3 | null {
    const n = this.nodeFor(groupId, sex)
    if (n && n.anchorLocal) return n.node.getTransform().getWorldTransform().multiplyPoint(n.anchorLocal)
    const a = AnatomyCatalogService.getAnchorCm(groupId, sex)
    const root = this.getSkeletonRoot(sex)
    if (!a || !root) return null
    return root.getTransform().getWorldTransform().multiplyPoint(new vec3(a[0], a[1], a[2]))
  }

  // ---- Index & build -------------------------------------------------------------

  private indexRoot(root: SceneObject, sex: SexKey): SkeletonIndex {
    const units = new Map<string, SceneObject>()
    const pivots = new Map<string, SceneObject>()
    const unknownNodes: string[] = []
    const walk = (o: SceneObject) => {
      const name = o.name
      if (name.startsWith("grp_")) {
        if (AnatomyCatalogService.hasGroup(name)) {
          if (!units.has(name)) units.set(name, o)
        } else if (!name.endsWith("_hit") && name.indexOf("_col") < 0) {
          unknownNodes.push(name)
        }
        return // units are leaves (§8.5 rule 1)
      }
      if (name.startsWith("pivot_")) {
        if (AnatomyCatalogService.isPivotNode(name)) {
          if (!pivots.has(name)) pivots.set(name, o)
        } else {
          unknownNodes.push(name)
        }
      }
      for (let i = 0; i < o.getChildrenCount(); i++) walk(o.getChild(i))
    }
    walk(root)

    const missingUnitIds: string[] = []
    const found: SceneObject[] = []
    for (const g of AnatomyCatalogService.getGroups()) {
      const node = units.get(g.groupId)
      if (!node) {
        missingUnitIds.push(g.groupId)
        continue
      }
      found.push(node)
      const visuals = node.getComponents("Component.RenderMeshVisual") as RenderMeshVisual[]
      const entry: GroupNode = {
        groupId: g.groupId,
        sex,
        access: g.access,
        root,
        node,
        visuals,
        hit: null,
        colliders: [],
        interactable: null,
        anchorLocal: null,
        look: null,
        shown: true,
        interactive: true
      }
      this.nodes.push(entry)
      const list = this.nodesByGroup.get(g.groupId) ?? []
      list.push(entry)
      this.nodesByGroup.set(g.groupId, list)
    }
    const missingPivots = AnatomyCatalogService.getPivotNodes().filter((p) => !pivots.has(p))
    if (missingUnitIds.length > 0) {
      print(
        `[RegionAndSelection] ERROR: ${root.name} lacks ${missingUnitIds.length} unit node(s): ` +
          `${missingUnitIds.slice(0, 12).join(", ")}${missingUnitIds.length > 12 ? ", ..." : ""}`
      )
    }
    if (missingPivots.length > 0) {
      print(
        `[RegionAndSelection] ERROR: ${root.name} lacks ${missingPivots.length} pivot node(s): ` +
          `${missingPivots.slice(0, 12).join(", ")}${missingPivots.length > 12 ? ", ..." : ""}`
      )
    }
    if (unknownNodes.length > 0) {
      print(`[RegionAndSelection] WARNING: ${root.name} has ${unknownNodes.length} node(s) unknown to the catalog: ${unknownNodes.slice(0, 8).join(", ")}`)
    }
    return {
      sex,
      root,
      frame: found.length > 0 ? this.lowestCommonParent(found) : null,
      pivots,
      missingUnitIds,
      missingPivots,
      unknownNodes,
      batcher: null
    }
  }

  private makeSelectable(n: GroupNode): void {
    // Box colliders from the catalog, authored in the wrapper root's cm space at rest. The GLB import
    // adds a x100 (m -> cm) node in between, so hosts are placed in world space with unit world scale.
    // One "<unitId>_hit" child of the unit node sits at the first box centre and carries the
    // Interactable (unit node origins sit at the skeleton root, so targeting the hit host aims at the
    // bone itself). A single box lives on the hit host; extra boxes on "_col<i>" children of it.
    const rootT = n.root.getTransform()
    const rootWorld = rootT.getWorldTransform()
    const rootRot = rootT.getWorldRotation()
    const boxes = AnatomyCatalogService.getCollidersCm(n.groupId, n.sex)
    const toWorld = (c: number[]) => rootWorld.multiplyPoint(new vec3(c[0], c[1], c[2]))
    const placeWorld = (obj: SceneObject, pos: vec3) => {
      const t = obj.getTransform()
      t.setWorldPosition(pos)
      t.setWorldRotation(rootRot)
      t.setWorldScale(vec3.one())
    }
    const addBox = (host: SceneObject, size: number[]) => {
      const collider = host.createComponent("Physics.ColliderComponent") as ColliderComponent
      collider.fitVisual = false
      const shape = Shape.createBoxShape()
      shape.size = new vec3(
        Math.max(COLLIDER_MIN_CM, size[0]),
        Math.max(COLLIDER_MIN_CM, size[1]),
        Math.max(COLLIDER_MIN_CM, size[2])
      )
      collider.shape = shape
      collider.debugDrawEnabled = this.debugColliders
      n.colliders.push(collider)
    }

    const c0 = getRealTimeNanos()
    const hit = global.scene.createSceneObject(`${n.groupId}_hit`)
    hit.setParent(n.node)
    placeWorld(hit, boxes.length > 0 ? toWorld(boxes[0].center) : rootT.getWorldPosition())
    n.hit = hit
    boxes.forEach((b, i) => {
      if (i === 0) {
        addBox(hit, b.size)
        return
      }
      const host = global.scene.createSceneObject(`${n.groupId}_col${i}`)
      host.setParent(hit)
      placeWorld(host, toWorld(b.center))
      addBox(host, b.size)
    })

    this.buildCost.colliders += (getRealTimeNanos() - c0) * 1e-9

    const a = AnatomyCatalogService.getAnchorCm(n.groupId, n.sex)
    if (a) {
      const world = toWorld(a)
      n.anchorLocal = n.node.getTransform().getInvertedWorldTransform().multiplyPoint(world)
    }
  }

  /** Queues Interactable creation in access priority, interleaving both skeletons. */
  private queueInteractables(): void {
    this.interactableQueue = this.nodes
      .map((n, i) => ({n, i}))
      .sort((a, b) => (ACCESS_PRIORITY[a.n.access] ?? 3) - (ACCESS_PRIORITY[b.n.access] ?? 3) || a.i - b.i)
      .map((x) => x.n)
    this.interactableFrames = 0
    // `direct` units (the far-pinch targets) exist immediately, inside OnStart.
    const t0 = getRealTimeNanos()
    while (this.interactableQueue.length > 0 && this.interactableQueue[0].access === "direct") {
      this.createInteractable(this.interactableQueue.shift() as GroupNode)
    }
    this.buildCost.interactables += (getRealTimeNanos() - t0) * 1e-9
    this.interactableEvent = this.createEvent("UpdateEvent")
    this.interactableEvent.bind(() => this.createInteractablesSlice())
  }

  /** Creates every queued Interactable now (skeletons are about to become visible). */
  private flushInteractables(): void {
    if (this.interactableQueue.length === 0) return
    const left = this.interactableQueue.length
    const t0 = getRealTimeNanos()
    while (this.interactableQueue.length > 0) this.createInteractable(this.interactableQueue.shift() as GroupNode)
    print(`[RegionAndSelection] placement confirmed: created the last ${left} interactable(s) in ${((getRealTimeNanos() - t0) * 1e-6).toFixed(0)} ms`)
    this.createInteractablesSlice()
  }

  private createInteractablesSlice(): void {
    const start = getRealTimeNanos()
    const budget = INTERACTABLE_BUDGET_MS * 1e6
    this.interactableFrames++
    while (this.interactableQueue.length > 0 && getRealTimeNanos() - start < budget) {
      this.createInteractable(this.interactableQueue.shift() as GroupNode)
    }
    this.buildCost.interactables += (getRealTimeNanos() - start) * 1e-9
    if (this.interactableQueue.length === 0 && this.interactableEvent) {
      this.interactableEvent.enabled = false
      this.removeEvent(this.interactableEvent)
      this.interactableEvent = null
      print(
        `[RegionAndSelection] interactables ready ${this.nodes.filter((n) => n.interactable).length}/${this.nodes.length} ` +
          `over ${this.interactableFrames} frame(s), ${(this.buildCost.interactables * 1000).toFixed(0)} ms total`
      )
      this.probeFrames("all interactables", 90)
    }
  }

  /** Logs the average / worst frame time over the next `frames` frames (B2 responsiveness check). */
  private probeFrames(label: string, frames: number): void {
    if (this.frameProbe) return
    this.frameProbe = {label, frames, sum: 0, max: 0}
    const e = this.createEvent("UpdateEvent")
    let skip = 2 // ignore the frame that created the probe and the next one
    e.bind(() => {
      const p = this.frameProbe
      if (!p) return
      if (skip-- > 0) return
      const dt = getDeltaTime()
      p.sum += dt
      p.max = Math.max(p.max, dt)
      if (--p.frames > 0) return
      const n = frames
      const d = this.getActiveDrawCalls()
      print(
        `[RegionAndSelection] frame probe (${p.label}): avg ${((p.sum / n) * 1000).toFixed(1)} ms ` +
          `(${(n / p.sum).toFixed(1)} fps), worst ${(p.max * 1000).toFixed(1)} ms over ${n} frames; ` +
          `skeleton draws male=${d.male} female=${d.female}; ` +
          `enabled interactables=${this.nodes.filter((x) => x.interactable && x.interactable.enabled && x.node.isEnabledInHierarchy).length}`
      )
      this.frameProbe = null
      e.enabled = false
      this.removeEvent(e)
    })
  }

  private createInteractable(n: GroupNode): void {
    if (!n.hit || n.interactable) return
    const interactable = n.hit.createComponent(Interactable.getTypeName()) as Interactable
    interactable.colliders = n.colliders.slice()
    interactable.onTriggerEnd.add(() => this.onGroupPicked(n))
    interactable.enabled = n.interactive
    n.interactable = interactable
  }

  /** True once every unit has its Interactable. */
  areInteractablesReady(): boolean {
    return this.initialized && this.interactableQueue.length === 0
  }

  private buildBatcher(index: SkeletonIndex | null): void {
    if (!index || !index.frame) return
    const units = this.nodes
      .filter((n) => n.sex === index.sex && n.visuals.length === 1)
      .map((n) => ({
        groupId: n.groupId,
        segmentId: AnatomyCatalogService.getSegmentOf(n.groupId) ?? "unsegmented",
        node: n.node,
        visual: n.visuals[0]
      }))
    const batcher = new SkeletonBatcher(index.sex, index.frame, {normal: this.normalMaterial, dim: this.dimMaterial})
    batcher.build(units)
    index.batcher = batcher
  }

  private reportIndex(indexSec: number, batchSec: number): void {
    const c = this.getIndexedNodeCount()
    const p = this.getIndexedPivotCount()
    const total = AnatomyCatalogService.getUnitCount()
    const pivots = AnatomyCatalogService.getPivotCount()
    const multi = this.nodes.filter((n) => n.visuals.length !== 1).map((n) => `${n.sex[0]}:${n.groupId}x${n.visuals.length}`)
    print(
      `[RegionAndSelection] indexed units male=${c.male}/${total} female=${c.female}/${total}; ` +
        `pivots male=${p.male}/${pivots} female=${p.female}/${pivots}; missing=[${this.getMissingUnitIds().join(", ")}]; ` +
        `colliders=${this.nodes.reduce((s, n) => s + n.colliders.length, 0)}; ` +
        `non-single-visual=[${multi.join(", ")}]; index+colliders ${(indexSec * 1000).toFixed(0)} ms ` +
        `(colliders ${(this.buildCost.colliders * 1000).toFixed(0)} ms, direct interactables ${(this.buildCost.interactables * 1000).toFixed(0)} ms, ` +
        `${this.interactableQueue.length} queued), ` +
        `batching ${(batchSec * 1000).toFixed(0)} ms`
    )
  }

  private reportDraws(label: string): void {
    for (const s of [this.skeletons.male, this.skeletons.female]) {
      if (!s) continue
      const st = s.batcher?.getStats()
      print(
        `[SkeletonBatcher] ${s.sex} ${label}: ` +
          (st
            ? `${st.batchableSegments}/${st.segments} segments batched, ${st.batchDraws} batch + ${st.unitDraws} unit draws ` +
              `(enabled skeleton only), ${st.cachedMeshes} meshes cached, status=${st.reason}`
            : "batching off")
      )
    }
  }

  // ---- Input ----------------------------------------------------------------------

  // Only direct model hits can answer an identification challenge.
  onStudyPick: (id: string) => boolean = () => false

  private onGroupPicked(n: GroupNode): void {
    if (!this.stateMachine || !n.interactive || !n.node.isEnabledInHierarchy) return
    if (this.onStudyPick(n.groupId)) return
    this.lastPickedSex = n.sex
    print(`[RegionAndSelection] picked ${n.root.name}/${n.groupId}`)
    this.stateMachine.selectGroup(n.groupId)
  }

  // ---- Apply state ----------------------------------------------------------------

  private detail = 0
  private enlarged: {node: SceneObject; position: vec3; scale: vec3}[] = []

  setDetail(level: number): void {
    this.detail = level
    if (this.stateMachine) this.apply(this.stateMachine.getContext())
  }

  private apply(ctx: Readonly<ExperienceContext>): void {
    for (const old of this.enlarged) {
      old.node.getTransform().setLocalScale(old.scale)
      old.node.getTransform().setLocalPosition(old.position)
    }
    this.enlarged = []
    if (!ctx.selectedGroupId || !ctx.placed) this.detail = 0
    const region = ctx.regionId
    const style: FilterStyle = ctx.filterStyle
    const selected = ctx.selectedGroupId
    const selectedUnits = selected ? AnatomyCatalogService.unitIdsOf(selected) : null
    const isolated = region !== null && style === "isolate"
    if (!selected) this.lastPickedSex = null
    if (ctx.placed) this.flushInteractables()
    // §8.3 hidden bones: selecting an occluded `list` unit hides the units covering it until the
    // selection changes. Only for a unit selection (a set may contain the covering units itself).
    const reveal = new Set<string>(selected && AnatomyCatalogService.isUnitId(selected) ? AnatomyCatalogService.getRevealHides(selected) : [])
    if (selected) reveal.delete(selected)
    this.revealHidden = Array.from(reveal)
    for (const n of this.nodes) {
      const member = region ? AnatomyCatalogService.isGroupInRegion(n.groupId, region) : true
      const focused = !!selectedUnits && selectedUnits.indexOf(n.groupId) >= 0
      // Selected visuals draw individually. Scale around the tracked anchor, never a pivot.
      if (this.detail === 2 && focused && selectedUnits?.length === 1 && n.anchorLocal) {
        const t = n.node.getTransform()
        const anchor = t.getWorldTransform().multiplyPoint(n.anchorLocal)
        this.enlarged.push({node: n.node, position: t.getLocalPosition(), scale: t.getLocalScale()})
        t.setLocalScale(t.getLocalScale().uniformScale(2))
        t.setWorldPosition(t.getWorldPosition().add(anchor.sub(t.getWorldTransform().multiplyPoint(n.anchorLocal))))
      }
      const shown = (!this.detail || focused) && (member || style !== "isolate") && !reveal.has(n.groupId)
      // Active filter (§8.3 / B2): only shown members are pickable; `list` units only while isolated.
      const interactive = shown && member && (n.access !== "list" || isolated)
      let look: GroupLook = "normal"
      if (selectedUnits) look = selectedUnits.indexOf(n.groupId) >= 0 ? "selected" : "dim"
      else if (!member) look = "dim"
      this.setShown(n, shown)
      this.setInteractive(n, interactive)
      this.setLook(n, look)
      this.skeletons[n.sex]?.batcher?.setUnitState(n.groupId, shown, look)
    }
    this.skeletons.male?.batcher?.flush()
    this.skeletons.female?.batcher?.flush()
  }

  private setShown(n: GroupNode, shown: boolean): void {
    if (n.shown === shown) return
    n.shown = shown
    n.node.enabled = shown
  }

  private setInteractive(n: GroupNode, interactive: boolean): void {
    if (n.interactive === interactive) return
    n.interactive = interactive
    if (n.interactable) n.interactable.enabled = interactive
    for (const c of n.colliders) c.enabled = interactive
  }

  private setLook(n: GroupNode, look: GroupLook): void {
    if (n.look === look) return
    n.look = look
    const mat = look === "selected" ? this.selectedMaterial : look === "dim" ? this.dimMaterial : this.normalMaterial
    for (const v of n.visuals) {
      const count = Math.max(1, v.getMaterialsCount())
      const mats: Material[] = []
      for (let i = 0; i < count; i++) mats.push(mat)
      v.materials = mats
    }
  }

  // ---- Helpers --------------------------------------------------------------------

  /** Resolves a unit ID, or a set ID to its first unit, on one skeleton. */
  private nodeFor(id: string, sex: SexKey): GroupNode | null {
    const unitId = AnatomyCatalogService.unitIdsOf(id)[0] ?? id
    return (this.nodesByGroup.get(unitId) ?? []).find((x) => x.sex === sex) ?? null
  }

  private drawCallsOf(s: SkeletonIndex | null): number {
    if (!s) return 0
    if (s.batcher && s.batcher.isActive()) return s.batcher.getStats().drawCalls
    let count = 0
    for (const n of this.nodes) {
      if (n.sex !== s.sex || !n.node.isEnabledInHierarchy) continue
      for (const v of n.visuals) if (v.enabled) count++
    }
    return count
  }

  /** Lowest common ancestor of the units' parents (the GLB's inner root for a full skeleton). */
  private lowestCommonParent(objs: SceneObject[]): SceneObject {
    const chain = (o: SceneObject): SceneObject[] => {
      const out: SceneObject[] = []
      let cur: SceneObject | null = o.getParent()
      while (cur) {
        out.unshift(cur)
        cur = cur.getParent()
      }
      return out
    }
    const chains = objs.map(chain)
    let lca = chains[0][0]
    for (let depth = 0; ; depth++) {
      const at = chains[0][depth]
      if (!at || !chains.every((c) => c[depth] !== undefined && c[depth].isSame(at))) break
      lca = at
    }
    return lca
  }

  private highlighted(): GroupNode[] {
    return this.nodes.filter((n) => n.look === "selected" && n.node.isEnabledInHierarchy)
  }

  private uniqueIds(list: GroupNode[]): string[] {
    const seen = new Set<string>()
    const out: string[] = []
    for (const n of list) {
      if (seen.has(n.groupId)) continue
      seen.add(n.groupId)
      out.push(n.groupId)
    }
    return out
  }
}
