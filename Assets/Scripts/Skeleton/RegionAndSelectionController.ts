import {Interactable} from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import {ExperienceStateMachine, StateChange} from "../App/ExperienceStateMachine"
import {ExperienceContext, FilterStyle} from "../App/ExperienceTypes"
import {AnatomyCatalogService} from "../Data/AnatomyCatalogService"
import {SexKey} from "../Data/AnatomyCatalogTypes"

/** Appearance of one group node (architecture §2.7). */
type GroupLook = "normal" | "dim" | "selected"

/** One `grp_*` node on one skeleton, with every sub-mesh visual and its box colliders. */
interface GroupNode {
  groupId: string
  sex: SexKey
  root: SceneObject
  node: SceneObject
  /** Every RenderMeshVisual of the group (multi-material groups have several). */
  visuals: RenderMeshVisual[]
  /** Child of the group node at the first collider centre: carries the Interactable. */
  hit: SceneObject | null
  colliders: ColliderComponent[]
  interactable: Interactable | null
  look: GroupLook | null
  shown: boolean
  interactive: boolean
}

const COLLIDER_MIN_CM = 6

/**
 * Region filtering + linked 40-group selection (docs/architecture.md §2.7).
 *
 * - Indexes the 40 `grp_*` nodes under both skeleton wrappers (Skeleton_Male_Root / Skeleton_Female_Root).
 * - Gives each group catalog box colliders (>= 6 cm per side, never mesh colliders) on child objects,
 *   plus one InteractionKit Interactable on the group node, so pinch/click selects it.
 * - Replaces the import-only GLB materials with three shared, opaque, unlit materials
 *   (Normal / Dim / Selected), applied to every sub-mesh visual of a group together.
 * - Region filter: `dim` dims non-members and disables their colliders; `isolate` disables
 *   non-member SceneObjects entirely (no render, no hits).
 * - Selection is by groupId: in Side-by-Side both skeletons' nodes highlight.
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
  @hint("Draw collider boxes (debug)")
  debugColliders: boolean = false

  private stateMachine: ExperienceStateMachine | null = null
  private unsubscribe: (() => void) | null = null
  private nodes: GroupNode[] = []
  private nodesByGroup = new Map<string, GroupNode[]>()
  private lastPickedSex: SexKey | null = null
  private initialized = false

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
      this.indexRoot(this.maleRoot, "male")
      this.indexRoot(this.femaleRoot, "female")
      for (const n of this.nodes) this.makeSelectable(n)
      this.initialized = true
      this.reportIndex()
    }
    stateMachine.setGroupVisibilityPredicate((groupId, regionId) =>
      AnatomyCatalogService.isGroupInRegion(groupId, regionId)
    )
    this.unsubscribe?.()
    this.unsubscribe = stateMachine.onChange((change: StateChange) => this.apply(change.context))
    this.apply(stateMachine.getContext())
  }

  // ---- Queries (read-only; used by the presenter and LEAF snapshot) ---------------

  /** Names of enabled group nodes currently showing the Selected material (one per active skeleton). */
  getHighlightedNodes(): string[] {
    return this.highlighted().map((n) => n.node.name)
  }

  /** Same as getHighlightedNodes, qualified by skeleton root, e.g. "Skeleton_Female_Root/grp_pelvis_hip_L". */
  getHighlightedNodePaths(): string[] {
    return this.highlighted().map((n) => `${n.root.name}/${n.node.name}`)
  }

  /** Group IDs whose node is enabled in the hierarchy on any active skeleton. */
  getActiveGroupIds(): string[] {
    return this.uniqueIds(this.nodes.filter((n) => n.node.isEnabledInHierarchy))
  }

  /** Group IDs that are both visible and pickable on any active skeleton. */
  getInteractiveGroupIds(): string[] {
    return this.uniqueIds(this.nodes.filter((n) => n.node.isEnabledInHierarchy && n.interactive))
  }

  getIndexedNodeCount(): {male: number; female: number} {
    return {
      male: this.nodes.filter((n) => n.sex === "male").length,
      female: this.nodes.filter((n) => n.sex === "female").length
    }
  }

  /** Skeleton the user last picked a group on (null when selection came from elsewhere). */
  getLastPickedSex(): SexKey | null {
    return this.lastPickedSex
  }

  getGroupNode(groupId: string, sex: SexKey): SceneObject | null {
    const n = (this.nodesByGroup.get(groupId) ?? []).find((x) => x.sex === sex)
    return n ? n.node : null
  }

  /** The pinch/click target of a group (holds its Interactable; positioned on the bone). */
  getGroupHitTarget(groupId: string, sex: SexKey): SceneObject | null {
    const n = (this.nodesByGroup.get(groupId) ?? []).find((x) => x.sex === sex)
    return n ? n.hit : null
  }

  getSkeletonRoot(sex: SexKey): SceneObject {
    return sex === "male" ? this.maleRoot : this.femaleRoot
  }

  /** World position of the group's catalog card anchor on the given skeleton. */
  getAnchorWorld(groupId: string, sex: SexKey): vec3 | null {
    const a = AnatomyCatalogService.getAnchorCm(groupId, sex)
    const root = this.getSkeletonRoot(sex)
    if (!a || !root) return null
    return root.getTransform().getWorldTransform().multiplyPoint(new vec3(a[0], a[1], a[2]))
  }

  // ---- Index & build -------------------------------------------------------------

  private indexRoot(root: SceneObject, sex: SexKey): void {
    const found = new Map<string, SceneObject>()
    const walk = (o: SceneObject) => {
      const id = AnatomyCatalogService.groupIdFromNodeName(o.name)
      if (id && !found.has(id)) {
        found.set(id, o)
        return // sub-meshes below a group belong to it
      }
      for (let i = 0; i < o.getChildrenCount(); i++) walk(o.getChild(i))
    }
    walk(root)
    for (const groupId of AnatomyCatalogService.getGroupIds()) {
      const node = found.get(groupId)
      if (!node) {
        print(`[RegionAndSelection] ERROR: ${root.name} has no node ${groupId}; group disabled on this skeleton`)
        continue
      }
      // All sub-mesh visuals: on the node itself and on any child mesh objects (multi-material splits).
      const visuals = node.getComponentsInDescendants("Component.RenderMeshVisual", false, true) as RenderMeshVisual[]
      const entry: GroupNode = {
        groupId,
        sex,
        root,
        node,
        visuals,
        hit: null,
        colliders: [],
        interactable: null,
        look: null,
        shown: true,
        interactive: true
      }
      this.nodes.push(entry)
      const list = this.nodesByGroup.get(groupId) ?? []
      list.push(entry)
      this.nodesByGroup.set(groupId, list)
    }
  }

  private makeSelectable(n: GroupNode): void {
    // Box colliders from the catalog, authored in the wrapper root's cm space. The GLB import adds a
    // x100 (m -> cm) node in between, so hosts are placed in world space with unit world scale.
    // One "<groupId>_hit" host per group sits at the first box centre and carries the Interactable
    // (GLB group pivots are at the feet, so targeting the hit host aims at the bone itself);
    // every box collider is a child of it.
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
    const hit = global.scene.createSceneObject(`${n.groupId}_hit`)
    hit.setParent(n.node)
    placeWorld(hit, boxes.length > 0 ? toWorld(boxes[0].center) : rootT.getWorldPosition())
    n.hit = hit
    boxes.forEach((b, i) => {
      const host = global.scene.createSceneObject(`${n.groupId}_col${i}`)
      host.setParent(hit)
      placeWorld(host, toWorld(b.center))
      const collider = host.createComponent("Physics.ColliderComponent") as ColliderComponent
      collider.fitVisual = false
      const shape = Shape.createBoxShape()
      shape.size = new vec3(
        Math.max(COLLIDER_MIN_CM, b.size[0]),
        Math.max(COLLIDER_MIN_CM, b.size[1]),
        Math.max(COLLIDER_MIN_CM, b.size[2])
      )
      collider.shape = shape
      collider.debugDrawEnabled = this.debugColliders
      n.colliders.push(collider)
    })

    const interactable = hit.createComponent(Interactable.getTypeName()) as Interactable
    interactable.colliders = n.colliders.slice()
    interactable.onTriggerEnd.add(() => this.onGroupPicked(n))
    n.interactable = interactable
  }

  private reportIndex(): void {
    const c = this.getIndexedNodeCount()
    const multi = this.nodes.filter((n) => n.visuals.length > 1).map((n) => `${n.sex[0]}:${n.groupId}x${n.visuals.length}`)
    print(
      `[RegionAndSelection] indexed groups male=${c.male}/40 female=${c.female}/40; ` +
        `colliders=${this.nodes.reduce((s, n) => s + n.colliders.length, 0)}; multi-visual=[${multi.join(", ")}]`
    )
  }

  // ---- Input ----------------------------------------------------------------------

  private onGroupPicked(n: GroupNode): void {
    if (!this.stateMachine || !n.interactive || !n.node.isEnabledInHierarchy) return
    this.lastPickedSex = n.sex
    print(`[RegionAndSelection] picked ${n.root.name}/${n.groupId}`)
    this.stateMachine.selectGroup(n.groupId)
  }

  // ---- Apply state ----------------------------------------------------------------

  private apply(ctx: Readonly<ExperienceContext>): void {
    const region = ctx.regionId
    const style: FilterStyle = ctx.filterStyle
    const selected = ctx.selectedGroupId
    if (!selected) this.lastPickedSex = null
    for (const n of this.nodes) {
      const member = region ? AnatomyCatalogService.isGroupInRegion(n.groupId, region) : true
      const shown = member || style !== "isolate"
      const interactive = member
      let look: GroupLook = "normal"
      if (selected) look = n.groupId === selected ? "selected" : "dim"
      else if (!member) look = "dim"
      this.setShown(n, shown)
      this.setInteractive(n, interactive)
      this.setLook(n, look)
    }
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

  private highlighted(): GroupNode[] {
    return this.nodes.filter((n) => n.look === "selected" && n.node.isEnabledInHierarchy)
  }

  private uniqueIds(list: GroupNode[]): string[] {
    const out: string[] = []
    for (const n of list) if (out.indexOf(n.groupId) < 0) out.push(n.groupId)
    return out
  }
}
