import {IK} from "InteractionKit.lspkg/IK"
import {Interactor, InteractorInputType} from "InteractionKit.lspkg/Core/Interactor/Interactor"
import {ExperienceStateMachine, StateChange} from "../App/ExperienceStateMachine"
import {PlacementSource} from "../App/ExperienceTypes"

const DEG2RAD = Math.PI / 180
const RAD2DEG = 180 / Math.PI
/** A gaze floor hit older than this no longer counts as "currently looking at the floor". */
const HIT_FRESH_SEC = 0.6
/** Longest frame counted toward the PLACING fallback delay (start-up hitches are not counted in full). */
const MAX_COUNTED_FRAME_SEC = 0.5
const RAY_LENGTH_CM = 1000
/** Floor points accepted from a gaze/pointer ray (horizontal distance from the user). */
const MIN_PICK_DIST_CM = 60
const MAX_PICK_DIST_CM = 500
/** Horizontal surfaces higher than the lowest one seen by more than this are tables/shelves, not floor. */
const FLOOR_TOLERANCE_CM = 8
/** Plausible floor depth below a standing user's eyes (rejects seats, tables, counters). */
const MIN_FLOOR_BELOW_EYES_CM = 130
const MAX_FLOOR_BELOW_EYES_CM = 220
/** Editor: horizontal hits this far above `previewFloorYcm` are furniture in the simulated room. */
const EDITOR_FURNITURE_MARGIN_CM = 12
/** The low probe aims this far below the gaze (World Query only sees inside the camera's field of view). */
const LOW_PROBE_DOWN_DEG = 15
const RETICLE_SMOOTHING = 10
const RETICLE_LIFT_CM = 0.3

type RayKind = "gaze" | "low"
const RAY_KINDS: readonly RayKind[] = ["gaze", "low"]

export interface PlacementPose {
  position: vec3
  yawRad: number
  source: PlacementSource
}

/**
 * Floor placement (docs/architecture.md §2.5, design brief "Where things live").
 *
 * While PLACING:
 *  - Hit-tests real surfaces with WorldQueryModule (guarded with try/catch). Two rays alternate:
 *    the gaze ray (where the user looks) and a low probe 15° below it (still inside the camera's
 *    field of view, which is all World Query can see). Together they keep a
 *    floor-height estimate = the lowest horizontal surface seen (normal within `maxFloorTiltDeg`
 *    of vertical). Horizontal hits clearly above it (tables, cabinets) are rejected.
 *    The Lens Studio Interactive Preview simulates depth, so this also works in Preview; the floor
 *    height there depends on the chosen preview environment, which is why it is measured, not assumed.
 *  - Shows a subtle floor reticle (ring + two footprints), smoothed (World Query updates ~5 Hz).
 *  - A pinch/click on empty space (not on UI) confirms. If nothing was placed manually within
 *    `fallbackDelaySec`, the guide moves to the deterministic fallback (`distanceCm` ahead on the
 *    measured floor); in the editor it also auto-confirms there. `placeAtFallback()` does it on demand.
 *  - `previewFloorYcm` is only a last resort for the editor when World Query never measured a floor.
 *
 * On confirm the floor anchor is moved to the point, yawed (Y only) so the skeletons' front (+Z)
 * faces the user, and its local scale is locked to (1,1,1). After that it never follows the user.
 */
@component
export class PlacementController extends BaseScriptComponent {
  @input
  @hint("Main camera SceneObject (Camera Object with DeviceTracking)")
  camera: SceneObject

  @input
  @hint("FloorAnchor: parent of both skeleton wrappers")
  floorAnchor: SceneObject

  @input
  @hint("PlacementGuide root: carries the floor reticle mesh")
  reticleRoot: SceneObject

  @input
  @hint("Unlit material for the reticle (light color; additive display)")
  reticleMaterial: Material

  @input
  @allowUndefined
  @hint("Optional 'Pinch to place' hint text")
  hintText: Text

  @input
  @hint("Default placement distance in front of the user (cm)")
  distanceCm: number = 290

  @input
  @hint("Seconds without a gaze floor hit before the deterministic fallback is used")
  fallbackDelaySec: number = 3

  @input
  @hint("Editor only: auto-confirm at the fallback after fallbackDelaySec without manual placement")
  autoConfirmFallbackInEditor: boolean = true

  @input
  // Measured: -177.1 (Sunlit Room), -173.1 (Evening Outdoor). Used when World Query has not
  // measured the floor yet, and to reject furniture tops in the simulated rooms.
  @hint("Editor: approximate Interactive Preview floor height in Lens world space (cm)")
  previewFloorYcm: number = -175

  @input
  @hint("Max angle between a surface normal and world up to accept it as floor (deg)")
  maxFloorTiltDeg: number = 15

  @input
  @hint("Diagnostics: print accepted/rejected World Query hits (~2 per second)")
  debugLogHits: boolean = false

  private stateMachine: ExperienceStateMachine | null = null
  private unsubscribers: Array<() => void> = []
  private reticleVisual: RenderMeshVisual | null = null

  private isEditor = false
  private sessions: Record<RayKind, HitTestSession | null> = {gaze: null, low: null}
  private worldQueryAvailable = false
  private floorY: number | null = null
  private gazeHitPos: vec3 | null = null
  private gazeHitTime = -1
  private lastDebugLogTime: Record<RayKind, number> = {gaze: -1, low: -1}

  private placing = false
  /**
   * Seconds spent in PLACING, accumulated from frame deltas clamped to MAX_COUNTED_FRAME_SEC so a
   * start-up hitch (v2: ~0.6-2 s to index 542 units and build draw batches) does not eat into the
   * fallback delay that users and LEAF rely on.
   */
  private placingElapsed = 0
  private reticlePos: vec3 | null = null
  private reticleVisible = false
  private lastPlacement: PlacementPose | null = null
  private triggerStartedOnEmpty = new Map<Interactor, boolean>()

  onAwake(): void {
    this.isEditor = global.deviceInfoSystem.isEditor()
    if (!this.camera || !this.floorAnchor || !this.reticleRoot || !this.reticleMaterial) {
      print("[PlacementController] ERROR: camera, floorAnchor, reticleRoot and reticleMaterial inputs are required")
      return
    }
    this.buildReticle()
    this.setReticleVisible(false)
    this.initWorldQuery()
    this.createEvent("UpdateEvent").bind(() => this.onUpdate())
    this.createEvent("LateUpdateEvent").bind(() => this.enforceAnchorScale())
    this.createEvent("OnStartEvent").bind(() => this.subscribeInteractors())
    this.createEvent("OnDestroyEvent").bind(() => this.teardown())
  }

  /** Called once by AppBootstrap. */
  init(stateMachine: ExperienceStateMachine): void {
    this.stateMachine = stateMachine
    this.unsubscribers.push(stateMachine.onChange((change: StateChange) => this.onStateChange(change)))
    if (stateMachine.isPlaced()) {
      this.stopPlacing()
    } else {
      this.beginPlacing()
    }
  }

  // ---- Public API ------------------------------------------------------------

  /** Places at the deterministic fallback (distanceCm ahead, on the measured floor) and confirms. */
  placeAtFallback(): boolean {
    if (!this.stateMachine || this.stateMachine.isPlaced()) return false
    this.confirmAt(this.computeFallbackPose("fallback"))
    return true
  }

  getLastPlacement(): PlacementPose | null {
    return this.lastPlacement
  }

  isWorldQueryAvailable(): boolean {
    return this.worldQueryAvailable
  }

  /** Measured floor height (world Y, cm) or null if World Query has not found a floor yet. */
  getMeasuredFloorY(): number | null {
    return this.floorY
  }

  getAnchorScale(): [number, number, number] {
    const s = this.floorAnchor.getTransform().getLocalScale()
    return [s.x, s.y, s.z]
  }

  getAnchorWorldPosition(): [number, number, number] {
    const p = this.floorAnchor.getTransform().getWorldPosition()
    return [p.x, p.y, p.z]
  }

  getAnchorYawDeg(): number {
    const f = this.floorAnchor.getTransform().getWorldRotation().multiplyVec3(new vec3(0, 0, 1))
    return Math.atan2(f.x, f.z) * RAD2DEG
  }

  // ---- State -----------------------------------------------------------------

  private onStateChange(change: StateChange): void {
    if (!change.context.placed && (change.previousContext.placed || change.command.type === "RESET")) {
      this.beginPlacing()
    } else if (change.context.placed) {
      this.stopPlacing()
    }
  }

  private beginPlacing(): void {
    this.placing = true
    this.placingElapsed = 0
    this.reticlePos = null
    this.gazeHitPos = null
    this.gazeHitTime = -1
    this.triggerStartedOnEmpty.clear()
    this.forEachSession((s) => s.start())
    print(
      `[PlacementController] PLACING (worldQuery=${this.worldQueryAvailable ? "on" : "unavailable"}, ` +
        `editor=${this.isEditor}, floorY=${this.floorY === null ? "unmeasured" : this.floorY.toFixed(1)})`
    )
  }

  private stopPlacing(): void {
    this.placing = false
    this.forEachSession((s) => s.stop())
    this.setReticleVisible(false)
    this.setHint(null)
  }

  // ---- Per-frame -------------------------------------------------------------

  private onUpdate(): void {
    if (!this.placing) return
    const now = getTime()
    const camT = this.camera.getTransform()
    const camPos = camT.getWorldPosition()
    const look = camT.getWorldRotation().multiplyVec3(new vec3(0, 0, -1))
    this.placingElapsed += Math.min(getDeltaTime(), MAX_COUNTED_FRAME_SEC)
    const elapsed = this.placingElapsed

    // 1) Real surfaces via World Query (async): gaze ray + low probe.
    this.requestHits(camPos, look)

    // 2) Choose the guide pose.
    const floorY = this.currentFloorY(camPos)
    let target: vec3 | null = null
    if (this.gazeHitPos && now - this.gazeHitTime <= HIT_FRESH_SEC) {
      target = this.gazeHitPos
    } else if (floorY !== null) {
      target = this.intersectFloor(camPos, look, floorY)
      if (!target && (this.isEditor || elapsed >= this.fallbackDelaySec)) {
        target = this.computeFallbackPose("fallback").position
      }
    }

    if (target) {
      const smoothed = this.reticlePos
        ? vec3.lerp(this.reticlePos, target, 1 - Math.exp(-RETICLE_SMOOTHING * getDeltaTime()))
        : target
      this.reticlePos = smoothed
      const t = this.reticleRoot.getTransform()
      t.setWorldPosition(new vec3(smoothed.x, smoothed.y + RETICLE_LIFT_CM, smoothed.z))
      t.setWorldRotation(quat.angleAxis(this.yawToward(smoothed, camPos), vec3.up()))
      this.setReticleVisible(true)
      this.setHint("Pinch to place", smoothed, camPos)
    } else {
      this.setReticleVisible(false)
      this.setHint("Look at the floor to place", camPos.add(this.flatten(look).uniformScale(120)).add(new vec3(0, -50, 0)), camPos)
    }

    // 3) Editor fallback: deterministic auto-placement so Preview and LEAF can always finish.
    if (this.isEditor && this.autoConfirmFallbackInEditor && elapsed >= this.fallbackDelaySec) {
      print(`[PlacementController] no manual placement after ${this.fallbackDelaySec}s -> fallback`)
      this.confirmAt(this.computeFallbackPose("fallback_auto"))
    }
  }

  private enforceAnchorScale(): void {
    const t = this.floorAnchor.getTransform()
    const s = t.getLocalScale()
    if (s.x !== 1 || s.y !== 1 || s.z !== 1) {
      t.setLocalScale(vec3.one())
      print(`[PlacementController] WARNING: FloorAnchor scale drifted to (${s.x}, ${s.y}, ${s.z}); relocked to (1,1,1)`)
    }
  }

  // ---- Confirmation ----------------------------------------------------------

  private subscribeInteractors(): void {
    const interactors = IK.InteractionManager.getInteractorsByType(InteractorInputType.All)
    for (const interactor of interactors) {
      this.unsubscribers.push(
        interactor.onTriggerStart.add((interactable) => {
          this.triggerStartedOnEmpty.set(interactor, interactable === null)
        })
      )
      this.unsubscribers.push(
        interactor.onTriggerEnd.add((interactable) => {
          const startedOnEmpty = this.triggerStartedOnEmpty.get(interactor) === true
          this.triggerStartedOnEmpty.delete(interactor)
          // Never place while the ray targets UI or another interactable.
          if (startedOnEmpty && interactable === null) this.onEmptyPinch(interactor)
        })
      )
    }
    print(`[PlacementController] listening to ${interactors.length} interactors for pinch/click placement`)
  }

  private onEmptyPinch(interactor: Interactor): void {
    if (!this.placing || !this.stateMachine || this.stateMachine.isPlaced()) return
    const camPos = this.camera.getTransform().getWorldPosition()

    // Pointer ray (mouse in Preview, hand ray on device) onto the measured floor.
    const floorY = this.currentFloorY(camPos)
    const start = interactor.startPoint
    const dir = interactor.direction
    const onFloor = floorY !== null && start && dir ? this.intersectFloor(start, dir, floorY) : null
    if (onFloor) {
      this.confirmAt({position: onFloor, yawRad: this.yawToward(onFloor, camPos), source: "floor_click"})
      return
    }
    // Otherwise confirm where the guide is (gaze hit or fallback).
    if (this.reticleVisible && this.reticlePos) {
      const p = new vec3(this.reticlePos.x, floorY ?? this.reticlePos.y, this.reticlePos.z)
      const fresh = this.gazeHitPos !== null && getTime() - this.gazeHitTime <= HIT_FRESH_SEC
      this.confirmAt({position: p, yawRad: this.yawToward(p, camPos), source: fresh ? "world_query" : "fallback"})
    }
  }

  private confirmAt(pose: PlacementPose): void {
    if (!this.stateMachine || this.stateMachine.isPlaced()) return
    const t = this.floorAnchor.getTransform()
    t.setWorldPosition(pose.position)
    t.setWorldRotation(quat.angleAxis(pose.yawRad, vec3.up()))
    t.setLocalScale(vec3.one())
    this.lastPlacement = pose
    const p = pose.position
    print(
      `[PlacementController] anchored FloorAnchor at (${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}) ` +
        `yaw=${(pose.yawRad * RAD2DEG).toFixed(1)}deg scale=(1,1,1) source=${pose.source} ` +
        `floor=${this.floorY === null ? "assumed" : "measured"}`
    )
    this.stateMachine.confirmPlacement()
  }

  private computeFallbackPose(source: PlacementSource): PlacementPose {
    const camT = this.camera.getTransform()
    const camPos = camT.getWorldPosition()
    let fwd = this.flatten(camT.getWorldRotation().multiplyVec3(new vec3(0, 0, -1)))
    if (fwd.length < 1e-4) fwd = new vec3(0, 0, -1)
    // On device with no measurement at all, assume eyes ~160 cm above the floor (explicit fallback only).
    const floorY = this.currentFloorY(camPos) ?? camPos.y - 160
    const flat = camPos.add(fwd.uniformScale(this.distanceCm))
    const position = new vec3(flat.x, floorY, flat.z)
    return {position, yawRad: this.yawToward(position, camPos), source}
  }

  /** Measured floor, else the editor's last-resort value, else null (device: never invent a floor). */
  private currentFloorY(camPos: vec3): number | null {
    if (this.floorY !== null) return this.floorY
    if (this.isEditor) return this.previewFloorYcm
    void camPos
    return null
  }

  // ---- World Query -----------------------------------------------------------

  private initWorldQuery(): void {
    try {
      const module = require("LensStudio:WorldQueryModule") as WorldQueryModule
      // One session per ray: sessions share the same depth data at no extra cost, and a shared
      // session would alias/blend the two rays. No engine filter; the reticle is smoothed here.
      for (const kind of RAY_KINDS) {
        const options = HitTestSessionOptions.create()
        options.filter = false
        this.sessions[kind] = module.createHitTestSessionWithOptions(options)
      }
      this.worldQueryAvailable = true
    } catch (e) {
      this.sessions = {gaze: null, low: null}
      this.worldQueryAvailable = false
      print(`[PlacementController] WorldQueryModule unavailable (${e}); using deterministic floor fallback`)
    }
  }

  private forEachSession(fn: (s: HitTestSession) => void): void {
    for (const kind of RAY_KINDS) {
      const s = this.sessions[kind]
      if (s) fn(s)
    }
  }

  private requestHits(camPos: vec3, look: vec3): void {
    if (!this.worldQueryAvailable) return
    // Low probe: the gaze pitched down by LOW_PROBE_DOWN_DEG (clamped), same heading.
    let fwd = this.flatten(look)
    if (fwd.length < 1e-4) fwd = new vec3(0, 0, -1)
    const gazePitch = Math.asin(Math.max(-1, Math.min(1, look.y)))
    const lowPitch = Math.max(-Math.PI / 2 + 0.01, gazePitch - LOW_PROBE_DOWN_DEG * DEG2RAD)
    const low = fwd.uniformScale(Math.cos(lowPitch)).add(new vec3(0, Math.sin(lowPitch), 0)).normalize()
    const dirs: Record<RayKind, vec3> = {gaze: look, low}
    for (const kind of RAY_KINDS) {
      const session = this.sessions[kind]
      if (!session) continue
      try {
        session.hitTest(camPos, camPos.add(dirs[kind].uniformScale(RAY_LENGTH_CM)), (hit) => this.onHit(hit, kind, camPos))
      } catch (e) {
        print(`[PlacementController] ${kind} hitTest failed (${e}); disabling that ray`)
        this.sessions[kind] = null
        if (!this.sessions.gaze && !this.sessions.low) this.worldQueryAvailable = false
      }
    }
  }

  private onHit(hit: WorldQueryHitTestResult | null | undefined, kind: RayKind, camPos: vec3): void {
    if (!this.placing) return
    if (!hit) {
      this.debug(kind, "no hit", null)
      return
    }
    const n = hit.normal.normalize()
    if (n.dot(vec3.up()) < Math.cos(this.maxFloorTiltDeg * DEG2RAD)) return
    const p = hit.position
    const below = camPos.y - p.y
    if (below < MIN_FLOOR_BELOW_EYES_CM || below > MAX_FLOOR_BELOW_EYES_CM) {
      this.debug(kind, `rejected (${below.toFixed(1)} cm below eyes)`, p)
      return
    }
    if (this.isEditor && p.y > this.previewFloorYcm + EDITOR_FURNITURE_MARGIN_CM) {
      this.debug(kind, `rejected as furniture (${(p.y - this.previewFloorYcm).toFixed(1)} cm above preview floor)`, p)
      return
    }
    // Lowest horizontal surface seen = floor.
    if (this.floorY === null || p.y < this.floorY - 0.5) {
      const prev = this.floorY
      this.floorY = p.y
      print(
        `[PlacementController] floor measured at Y=${p.y.toFixed(1)} cm (${below.toFixed(1)} cm below eyes, ` +
          `via ${kind} ray${prev === null ? "" : `, was ${prev.toFixed(1)}`})`
      )
    } else if (p.y > this.floorY + FLOOR_TOLERANCE_CM) {
      this.debug(kind, `raised surface ignored (${(p.y - this.floorY).toFixed(1)} cm above floor)`, p)
      return
    }
    if (kind === "gaze") {
      this.gazeHitPos = new vec3(p.x, this.floorY, p.z)
      this.gazeHitTime = getTime()
    }
    this.debug(kind, "floor hit", p)
  }

  private debug(kind: RayKind, msg: string, p: vec3 | null): void {
    if (!this.debugLogHits) return
    const now = getTime()
    if (now - this.lastDebugLogTime[kind] < 0.5) return
    this.lastDebugLogTime[kind] = now
    const at = p ? ` at (${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)})` : ""
    print(`[PlacementController] ${kind}: ${msg}${at}`)
  }

  // ---- Helpers ---------------------------------------------------------------

  /** Ray/plane (y = floorY) intersection, accepted only within a comfortable horizontal range. */
  private intersectFloor(origin: vec3, dir: vec3, floorY: number): vec3 | null {
    if (dir.y > -1e-3) return null
    const t = (floorY - origin.y) / dir.y
    if (t <= 0) return null
    const p = origin.add(dir.uniformScale(t))
    const horiz = Math.hypot(p.x - origin.x, p.z - origin.z)
    if (horiz < MIN_PICK_DIST_CM || horiz > MAX_PICK_DIST_CM) return null
    return p
  }

  /** Yaw (rad) about +Y so that local +Z at `from` points at `to` (horizontal only). */
  private yawToward(from: vec3, to: vec3): number {
    return Math.atan2(to.x - from.x, to.z - from.z)
  }

  private flatten(v: vec3): vec3 {
    const f = new vec3(v.x, 0, v.z)
    return f.length > 1e-6 ? f.normalize() : f
  }

  private setReticleVisible(visible: boolean): void {
    this.reticleVisible = visible
    if (this.reticleVisual && this.reticleVisual.enabled !== visible) this.reticleVisual.enabled = visible
  }

  private setHint(text: string | null, at?: vec3, camPos?: vec3): void {
    if (!this.hintText) return
    const obj = this.hintText.getSceneObject()
    if (text === null || !at || !camPos) {
      if (obj.enabled) obj.enabled = false
      return
    }
    if (!obj.enabled) obj.enabled = true
    if (this.hintText.text !== text) this.hintText.text = text
    const t = obj.getTransform()
    // Float the hint ~25 cm above the guide, facing the user (yaw only).
    const pos = new vec3(at.x, at.y + 25, at.z)
    t.setWorldPosition(pos)
    t.setWorldRotation(quat.angleAxis(this.yawToward(pos, camPos), vec3.up()))
  }

  /** Flat ring (r 42-46 cm) plus two footprints, built once with MeshBuilder; faces +Y, double-sided. */
  private buildReticle(): void {
    const builder = new MeshBuilder([
      {name: "position", components: 3},
      {name: "normal", components: 3},
      {name: "texture0", components: 2}
    ])
    builder.topology = MeshTopology.Triangles
    builder.indexType = MeshIndexType.UInt16

    const verts: number[] = []
    const indices: number[] = []
    const pushQuad = (a: vec3, b: vec3, c: vec3, d: vec3) => {
      const base = verts.length / 8
      for (const v of [a, b, c, d]) verts.push(v.x, 0, v.z, 0, 1, 0, 0, 0)
      // Both windings so the guide shows regardless of culling.
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3)
      indices.push(base, base + 2, base + 1, base, base + 3, base + 2)
    }

    const segments = 64
    const rIn = 42
    const rOut = 46
    for (let i = 0; i < segments; i++) {
      const a0 = (i / segments) * Math.PI * 2
      const a1 = ((i + 1) / segments) * Math.PI * 2
      pushQuad(
        new vec3(Math.cos(a0) * rIn, 0, Math.sin(a0) * rIn),
        new vec3(Math.cos(a0) * rOut, 0, Math.sin(a0) * rOut),
        new vec3(Math.cos(a1) * rOut, 0, Math.sin(a1) * rOut),
        new vec3(Math.cos(a1) * rIn, 0, Math.sin(a1) * rIn)
      )
    }
    // Footprints: 9 x 24 cm, toes toward local +Z (the user).
    for (const cx of [-11, 11]) {
      pushQuad(
        new vec3(cx - 4.5, 0, -12),
        new vec3(cx + 4.5, 0, -12),
        new vec3(cx + 4.5, 0, 12),
        new vec3(cx - 4.5, 0, 12)
      )
    }

    builder.appendVerticesInterleaved(verts)
    builder.appendIndices(indices)
    if (!builder.isValid()) {
      print("[PlacementController] ERROR: reticle mesh is invalid")
      return
    }
    builder.updateMesh()

    const visual = this.reticleRoot.createComponent("Component.RenderMeshVisual")
    visual.mesh = builder.getMesh()
    visual.mainMaterial = this.reticleMaterial
    this.reticleVisual = visual
  }

  private teardown(): void {
    for (const u of this.unsubscribers) u()
    this.unsubscribers = []
    this.forEachSession((s) => s.stop())
  }
}
