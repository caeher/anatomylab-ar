/**
 * Draw-call batching for one skeleton (docs/architecture.md §8.11, milestone B2).
 *
 * With one mesh per unit a skeleton would cost 273 draw calls (546 in Side-by-Side). The batcher
 * merges, at start, the units of each rigid segment (`segmentId`, 20 per skeleton) that share the
 * same appearance into one MeshBuilder mesh:
 *
 * - The `grp_*` nodes keep existing with their colliders and Interactables; only their
 *   RenderMeshVisual is disabled while a batch draws them.
 * - A batch hangs from the lowest common pivot of its segment, so it follows that pivot rigidly.
 *   Its frame equals the GLB's inner root at rest, which is also the space the unit vertices live in
 *   (§8.5 rule 3), so rest-pose geometry is copied without drift.
 * - Geometry depends only on membership; appearance is the material. Each segment has at most two
 *   batches (normal, dim); selected units always draw themselves with the Selected material.
 *   Membership meshes are cached, so the common cases (rest, full dim on selection, region filters)
 *   never rebuild after their first use.
 * - On a change only dirty segments are re-evaluated (`flush`).
 * - `setSegmentUnbatched` lets the articulation layer (B4) hand a segment back to per-unit drawing
 *   while bones inside it move relative to each other.
 *
 * Plan B (§8.11): when the imported meshes cannot be read (no position/color data, non-triangle
 * topology, > 65 535 vertices per batch), the affected segment — or the whole skeleton — falls back
 * to per-unit drawing and logs why. Behaviour is unchanged, only the draw count differs.
 */

export type UnitLook = "normal" | "dim" | "selected"

/** One unit as the batcher sees it. */
export interface BatchUnitInput {
  groupId: string
  segmentId: string
  node: SceneObject
  visual: RenderMeshVisual
}

interface AttributeSpec {
  /** Name written in the MeshBuilder layout (what the shader reads). */
  name: string
  components: number
  /** Names tried when reading the imported mesh. */
  readNames: string[]
  required: boolean
  normalized?: boolean
}

/** Attributes copied into batches; `color` carries the baked COLOR_0 vertex colours. */
const ATTRIBUTES: AttributeSpec[] = [
  {name: "position", components: 3, readNames: ["position"], required: true},
  {name: "normal", components: 3, readNames: ["normal"], required: false, normalized: true},
  {name: "texture0", components: 2, readNames: ["texture0"], required: false},
  {name: "color", components: 4, readNames: ["color", "color0"], required: true}
]

const MAX_UINT16_VERTICES = 65535
/** Membership meshes kept per skeleton beyond the ones currently drawn. */
const MESH_CACHE_LIMIT = 96

interface UnitGeometry {
  /** Interleaved per the batcher layout, already in the batch frame. */
  verts: Float32Array
  indices: Uint16Array | Uint32Array
  vertexCount: number
}

interface UnitEntry {
  input: BatchUnitInput
  /** Index inside its segment (membership keys). */
  slot: number
  geom: UnitGeometry | null
  shown: boolean
  look: UnitLook
}

interface Bucket {
  look: "normal" | "dim"
  obj: SceneObject
  visual: RenderMeshVisual
  key: string
}

interface Segment {
  id: string
  units: UnitEntry[]
  host: SceneObject
  normal: Bucket | null
  dim: Bucket | null
  dirty: boolean
  /** Set by the articulation layer while bones inside the segment move relative to each other. */
  unbatched: boolean
  /** False when the segment's geometry could not be batched (plan B for this segment). */
  batchable: boolean
  reason: string
}

export interface BatcherStats {
  active: boolean
  segments: number
  batchableSegments: number
  /** Enabled batch visuals on an enabled skeleton. */
  batchDraws: number
  /** Enabled per-unit visuals on an enabled skeleton (selected / unbatched units). */
  unitDraws: number
  /** batchDraws + unitDraws. */
  drawCalls: number
  cachedMeshes: number
  reason: string
}

export class SkeletonBatcher {
  private readonly segments = new Map<string, Segment>()
  private readonly entries = new Map<string, UnitEntry>()
  private readonly meshCache = new Map<string, RenderMesh>()
  private layout: AttributeSpec[] = []
  private readNames = new Map<string, string>()
  private stride = 0
  private active = false
  private reason = "not built"

  /**
   * @param label   for logs, e.g. "male"
   * @param frame   the GLB's inner root (the space unit vertices are authored in)
   * @param materials shared Normal / Dim materials for batches
   */
  constructor(
    private readonly label: string,
    private readonly frame: SceneObject,
    private readonly materials: {normal: Material; dim: Material}
  ) {}

  isActive(): boolean {
    return this.active
  }

  getReason(): string {
    return this.reason
  }

  /**
   * Reads the rest-pose geometry of every unit and creates the batch objects. Must run while the
   * skeleton is at rest. Returns false (and draws per unit) when batching is not possible.
   */
  build(units: BatchUnitInput[]): boolean {
    this.segments.clear()
    this.entries.clear()
    if (units.length === 0 || !this.frame) {
      this.reason = "no units"
      return false
    }
    if (!this.resolveLayout(units)) {
      this.markAllUnbatched()
      return false
    }

    // Group by segment, keeping catalog order.
    for (const u of units) {
      let seg = this.segments.get(u.segmentId)
      if (!seg) {
        seg = {
          id: u.segmentId,
          units: [],
          host: this.frame,
          normal: null,
          dim: null,
          dirty: true,
          unbatched: false,
          batchable: true,
          reason: ""
        }
        this.segments.set(u.segmentId, seg)
      }
      const entry: UnitEntry = {input: u, slot: seg.units.length, geom: null, shown: true, look: "normal"}
      seg.units.push(entry)
      this.entries.set(u.groupId, entry)
    }

    let failed = 0
    this.segments.forEach((seg) => {
      seg.host = this.lowestCommonAncestor(seg.units.map((e) => e.input.node.getParent() ?? this.frame))
      let total = 0
      for (const e of seg.units) {
        e.geom = this.readGeometry(e.input)
        if (!e.geom) {
          seg.batchable = false
          seg.reason = `${e.input.groupId}: unreadable mesh`
        } else {
          total += e.geom.vertexCount
        }
      }
      if (seg.batchable && total > MAX_UINT16_VERTICES) {
        seg.batchable = false
        seg.reason = `${total} vertices > ${MAX_UINT16_VERTICES}`
      }
      if (seg.batchable) {
        const layer = seg.units[0].input.node.layer
        seg.normal = this.createBucket(seg, "normal", layer)
        seg.dim = this.createBucket(seg, "dim", layer)
      } else {
        failed++
        print(`[SkeletonBatcher] ${this.label}: segment ${seg.id} drawn per unit (${seg.reason})`)
      }
    })
    this.active = failed < this.segments.size
    this.reason = this.active ? (failed > 0 ? `${failed} segment(s) per unit` : "ok") : "no batchable segment"
    return this.active
  }

  /** Records the state the selection controller decided for one unit; applied on `flush`. */
  setUnitState(groupId: string, shown: boolean, look: UnitLook): void {
    const e = this.entries.get(groupId)
    if (!e || (e.shown === shown && e.look === look)) return
    e.shown = shown
    e.look = look
    const seg = this.segments.get(e.input.segmentId)
    if (seg) seg.dirty = true
  }

  /** B4 hook: draw a segment per unit while its bones move relative to each other. */
  setSegmentUnbatched(segmentId: string, unbatched: boolean): void {
    const seg = this.segments.get(segmentId)
    if (!seg || seg.unbatched === unbatched) return
    seg.unbatched = unbatched
    seg.dirty = true
  }

  /**
   * B4: `pivot_*` node names strictly between a segment's batch host and its units. A batch follows its
   * host rigidly, so only a rotation of one of THESE pivots moves bones relative to the batch and
   * requires `setSegmentUnbatched(segment, true)`. Empty for segments that are not batched.
   */
  getSegmentInnerPivots(): Map<string, string[]> {
    const out = new Map<string, string[]>()
    this.segments.forEach((seg) => {
      const names: string[] = []
      if (seg.batchable) {
        for (const e of seg.units) {
          let cur = e.input.node.getParent()
          while (cur && !cur.isSame(seg.host) && !cur.isSame(this.frame)) {
            if (cur.name.startsWith("pivot_") && names.indexOf(cur.name) < 0) names.push(cur.name)
            cur = cur.getParent()
          }
        }
      }
      out.set(seg.id, names)
    })
    return out
  }

  /** Segments currently handed back to per-unit drawing by the articulation layer. */
  getUnbatchedSegments(): string[] {
    const out: string[] = []
    this.segments.forEach((seg) => {
      if (seg.unbatched) out.push(seg.id)
    })
    return out
  }

  /** Re-evaluates dirty segments only. */
  flush(): void {
    this.segments.forEach((seg) => {
      if (!seg.dirty) return
      seg.dirty = false
      this.applySegment(seg)
    })
  }

  /** Marks every segment dirty and applies (after a bulk external change). */
  refreshAll(): void {
    this.segments.forEach((seg) => (seg.dirty = true))
    this.flush()
  }

  getStats(): BatcherStats {
    let batchDraws = 0
    let unitDraws = 0
    let batchable = 0
    this.segments.forEach((seg) => {
      if (seg.batchable) batchable++
      for (const b of [seg.normal, seg.dim]) if (b && b.visual.enabled && b.obj.isEnabledInHierarchy) batchDraws++
    })
    this.entries.forEach((e) => {
      if (e.input.visual.enabled && e.input.node.isEnabledInHierarchy) unitDraws++
    })
    return {
      active: this.active,
      segments: this.segments.size,
      batchableSegments: batchable,
      batchDraws,
      unitDraws,
      drawCalls: batchDraws + unitDraws,
      cachedMeshes: this.meshCache.size,
      reason: this.reason
    }
  }

  // ---- Internals --------------------------------------------------------------------

  private markAllUnbatched(): void {
    this.active = false
    print(`[SkeletonBatcher] ${this.label}: batching disabled (${this.reason}); drawing ${this.entries.size} units individually`)
  }

  /** Picks the attributes present on every unit mesh (position and color are required). */
  private resolveLayout(units: BatchUnitInput[]): boolean {
    const present = new Map<string, string>()
    for (const spec of ATTRIBUTES) {
      let chosen: string | null = null
      for (const name of spec.readNames) {
        if (units.every((u) => this.attributeLength(u.visual.mesh, name, spec.components))) {
          chosen = name
          break
        }
      }
      if (chosen) present.set(spec.name, chosen)
      else if (spec.required) {
        this.reason = `imported meshes expose no '${spec.readNames.join("'/'")}' vertex data`
        return false
      }
    }
    this.layout = ATTRIBUTES.filter((a) => present.has(a.name))
    this.readNames = present
    this.stride = this.layout.reduce((s, a) => s + a.components, 0)
    print(
      `[SkeletonBatcher] ${this.label}: layout ${this.layout.map((a) => `${a.name}<-${present.get(a.name)}`).join(", ")} ` +
        `(stride ${this.stride})`
    )
    return true
  }

  /** Vertex count when `name` exists with `components` per vertex, else 0. */
  private attributeLength(mesh: RenderMesh | null, name: string, components: number): number {
    if (!mesh) return 0
    try {
      const pos = mesh.getVertexDataForAttribute("position")
      const data = name === "position" ? pos : mesh.getVertexDataForAttribute(name)
      if (!pos || !data || pos.length === 0 || pos.length % 3 !== 0) return 0
      const n = pos.length / 3
      return data.length === n * components ? n : 0
    } catch (e) {
      return 0
    }
  }

  private readGeometry(u: BatchUnitInput): UnitGeometry | null {
    const mesh = u.visual.mesh
    if (!mesh) return null
    try {
      if (mesh.topology !== MeshTopology.Triangles) return null
      const indices = mesh.getIndexBuffer()
      if (!indices || indices.length === 0 || indices.length % 3 !== 0) return null
      const pos = mesh.getVertexDataForAttribute(this.readNames.get("position") as string)
      const n = pos.length / 3
      // Unit vertices -> batch space. The batch object's frame equals `frame` at rest, so this is
      // (bucket world)^-1 * (unit world) = (frame world)^-1 * (unit world).
      const toBatch = this.frame
        .getTransform()
        .getInvertedWorldTransform()
        .mult(u.node.getTransform().getWorldTransform())
      const identity = this.isIdentity(toBatch)
      const verts = new Float32Array(n * this.stride)
      let offset = 0
      for (const spec of this.layout) {
        const src = spec.name === "position" ? pos : mesh.getVertexDataForAttribute(this.readNames.get(spec.name) as string)
        const c = spec.components
        for (let i = 0; i < n; i++) {
          const o = i * this.stride + offset
          if (spec.name === "position" && !identity) {
            const p = toBatch.multiplyPoint(new vec3(src[i * 3], src[i * 3 + 1], src[i * 3 + 2]))
            verts[o] = p.x
            verts[o + 1] = p.y
            verts[o + 2] = p.z
          } else {
            for (let k = 0; k < c; k++) verts[o + k] = src[i * c + k]
          }
        }
        offset += c
      }
      return {verts, indices, vertexCount: n}
    } catch (e) {
      print(`[SkeletonBatcher] ${this.label}: cannot read ${u.groupId}: ${e}`)
      return null
    }
  }

  private isIdentity(m: mat4): boolean {
    const id = mat4.identity()
    const cols: [vec4, vec4][] = [
      [m.column0, id.column0],
      [m.column1, id.column1],
      [m.column2, id.column2],
      [m.column3, id.column3]
    ]
    for (const [a, b] of cols) {
      if (Math.abs(a.x - b.x) > 1e-5 || Math.abs(a.y - b.y) > 1e-5 || Math.abs(a.z - b.z) > 1e-5 || Math.abs(a.w - b.w) > 1e-5)
        return false
    }
    return true
  }

  private createBucket(seg: Segment, look: "normal" | "dim", layer: LayerSet): Bucket {
    const obj = global.scene.createSceneObject(`batch_${seg.id}_${look}`)
    obj.setParent(seg.host)
    obj.layer = layer
    // Same world frame as the GLB inner root at rest (vertices are copied in that space).
    const f = this.frame.getTransform()
    const t = obj.getTransform()
    t.setWorldPosition(f.getWorldPosition())
    t.setWorldRotation(f.getWorldRotation())
    t.setWorldScale(f.getWorldScale())
    const visual = obj.createComponent("Component.RenderMeshVisual") as RenderMeshVisual
    visual.mainMaterial = look === "normal" ? this.materials.normal : this.materials.dim
    visual.enabled = false
    obj.enabled = false
    return {look, obj, visual, key: ""}
  }

  private applySegment(seg: Segment): void {
    if (!this.active || !seg.batchable || seg.unbatched) {
      for (const e of seg.units) e.input.visual.enabled = e.shown
      this.hideBucket(seg.normal)
      this.hideBucket(seg.dim)
      return
    }
    const normal: UnitEntry[] = []
    const dim: UnitEntry[] = []
    for (const e of seg.units) {
      const batched = e.shown && e.look !== "selected" && e.geom !== null
      if (batched) (e.look === "normal" ? normal : dim).push(e)
      e.input.visual.enabled = e.shown && !batched
    }
    const okNormal = this.showBucket(seg, seg.normal, normal)
    const okDim = this.showBucket(seg, seg.dim, dim)
    if (!okNormal || !okDim) {
      // Mesh creation failed at runtime: plan B for this segment.
      seg.batchable = false
      seg.reason = "MeshBuilder produced an invalid mesh"
      print(`[SkeletonBatcher] ${this.label}: segment ${seg.id} drawn per unit (${seg.reason})`)
      this.applySegment(seg)
    }
  }

  private hideBucket(b: Bucket | null): void {
    if (!b) return
    if (b.visual.enabled) b.visual.enabled = false
    if (b.obj.enabled) b.obj.enabled = false
  }

  private showBucket(seg: Segment, b: Bucket | null, members: UnitEntry[]): boolean {
    if (!b) return members.length === 0
    if (members.length === 0) {
      this.hideBucket(b)
      return true
    }
    const key = `${seg.id}|${members.map((e) => e.slot).join(",")}`
    if (b.key !== key) {
      const mesh = this.meshFor(key, members)
      if (!mesh) return false
      b.visual.mesh = mesh
      b.key = key
    } else {
      this.touchCache(key)
    }
    if (!b.obj.enabled) b.obj.enabled = true
    if (!b.visual.enabled) b.visual.enabled = true
    return true
  }

  private meshFor(key: string, members: UnitEntry[]): RenderMesh | null {
    const cached = this.meshCache.get(key)
    if (cached) {
      this.touchCache(key)
      return cached
    }
    let vertexCount = 0
    let indexCount = 0
    for (const e of members) {
      vertexCount += (e.geom as UnitGeometry).vertexCount
      indexCount += (e.geom as UnitGeometry).indices.length
    }
    if (vertexCount > MAX_UINT16_VERTICES) return null
    const verts = new Float32Array(vertexCount * this.stride)
    const indices = new Uint16Array(indexCount)
    let v = 0
    let i = 0
    for (const e of members) {
      const g = e.geom as UnitGeometry
      verts.set(g.verts, v * this.stride)
      for (let k = 0; k < g.indices.length; k++) indices[i + k] = g.indices[k] + v
      v += g.vertexCount
      i += g.indices.length
    }
    const builder = new MeshBuilder(
      this.layout.map((a) =>
        a.normalized ? {name: a.name, components: a.components, normalized: true} : {name: a.name, components: a.components}
      )
    )
    builder.topology = MeshTopology.Triangles
    builder.indexType = MeshIndexType.UInt16
    builder.appendVerticesInterleavedFromTypedArray(verts, verts.length)
    builder.appendIndicesFromTypedArray(indices, indices.length)
    if (!builder.isValid()) return null
    builder.updateMesh()
    const mesh = builder.getMesh()
    this.meshCache.set(key, mesh)
    this.evictCache()
    return mesh
  }

  private touchCache(key: string): void {
    const m = this.meshCache.get(key)
    if (!m) return
    this.meshCache.delete(key)
    this.meshCache.set(key, m)
  }

  /** Drops the least recently used membership meshes that no batch is drawing. */
  private evictCache(): void {
    if (this.meshCache.size <= MESH_CACHE_LIMIT) return
    const inUse = new Set<string>()
    this.segments.forEach((seg) => {
      if (seg.normal?.key) inUse.add(seg.normal.key)
      if (seg.dim?.key) inUse.add(seg.dim.key)
    })
    for (const key of Array.from(this.meshCache.keys())) {
      if (this.meshCache.size <= MESH_CACHE_LIMIT) break
      if (!inUse.has(key)) this.meshCache.delete(key)
    }
  }

  private lowestCommonAncestor(objs: SceneObject[]): SceneObject {
    const chain = (o: SceneObject): SceneObject[] => {
      const out: SceneObject[] = []
      let cur: SceneObject | null = o
      while (cur) {
        out.unshift(cur)
        if (cur.isSame(this.frame)) break
        cur = cur.getParent()
      }
      return out
    }
    const chains = objs.map(chain)
    let lca: SceneObject = this.frame
    for (let depth = 0; ; depth++) {
      const at = chains[0][depth]
      if (!at || !chains.every((c) => c[depth] !== undefined && c[depth].isSame(at))) break
      lca = at
    }
    return lca
  }
}
