import {Interactable} from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import {LeafSingleHandInteractor} from "Leaf.lspkg/Interactors/interactor/handInput/LeafHandInteractor"
import {LeafHandInteractor} from "Leaf.lspkg/Interactors/interactor/LeafTwoHandInteractor"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {findSceneObjectByName, sleep, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {AnatomyCatalogService} from "../../Data/AnatomyCatalogService"
import {SexKey} from "../../Data/AnatomyCatalogTypes"
import {AnatomyLabTestApi, getAnatomyLabTestApi, GroupTarget, TestSnapshot} from "../TestHooks"

/** UIPressGuard accepts one UI press per 0.8 s; space presses a little wider. */
const PRESS_SPACING_MS = 950
/** PlacementController.fallbackDelaySec is 3 s; allow for Lens start-up. */
const PLACEMENT_TIMEOUT_MS = 6000
const PLACEMENT_SOURCES = ["floor_click", "world_query", "fallback", "fallback_auto"]
const STATE_TIMEOUT_MS = 3000

export const PELVIS_REGION_ID = "region_06_pelvis"
/** v2: 273 selectable units per skeleton (architecture §8.1). */
export const TOTAL_GROUPS = AnatomyCatalogService.getUnitCount()
/** Pickable with no filter: every unit except the 19 `list` units (§8.3, active filter B2). */
export const TOTAL_PICKABLE = TOTAL_GROUPS - AnatomyCatalogService.getUnitIdsByAccess("list").length
export const MALE_ROOT = "Skeleton_Male_Root"
export const FEMALE_ROOT = "Skeleton_Female_Root"
/** SkeletonManager places the wrappers at x = ∓37.5 cm in Side-by-Side. */
export const SIDE_OFFSET_CM = 37.5
export const HIP_L = "grp_pelvis_hip_L"

/**
 * Shared steps for the LEAF scenarios of docs/architecture.md §6.4 (one Scenario component per file
 * next to this one). Each ordinary preview run resets the Lens, so every scenario starts from a clean
 * PLACING state. State is read only through the read-only TestHooks global; every change goes through
 * a real pinch of LEAF's simulated right hand on a real Interactable, dispatched by IK's
 * InteractionManager exactly like a user's pinch (hover -> trigger start -> trigger end).
 */
export class AnatomyLabTestDriver {
  private readonly hand: LeafSingleHandInteractor = LeafHandInteractor.get("right")
  private lastPressMs = -1e9

  constructor(private readonly tag: string) {}

  // ---- Reading ----------------------------------------------------------------------

  get api(): AnatomyLabTestApi {
    const api = getAnatomyLabTestApi()
    if (!api) throw new Error("globalThis.__anatomyLabApp (TestHooks) is not installed")
    return api
  }

  snap(): TestSnapshot {
    return this.api.getSnapshot()
  }

  log(label: string, data: unknown): void {
    print(`[LEAF][${this.tag}] ${label} ${JSON.stringify(data)}`)
  }

  /** Compact view of the values the §6.4 criteria assert on. */
  summary(s: TestSnapshot = this.snap()): Record<string, unknown> {
    return {
      state: s.state,
      mode: s.mode,
      region: s.activeRegionId,
      filter: s.filterStyle,
      selected: s.selectedGroupId,
      activeRoots: s.activeRoots,
      rootLocalX: s.rootLocalX,
      anchorScale: s.anchorScale,
      heightsCm: s.heightsCm,
      floorYcm: s.floorYcm,
      highlightedNodes: s.highlightedNodes,
      highlightedNodePaths: s.highlightedNodePaths,
      visibleCardCount: s.visibleCardCount,
      cardTitle: s.cardTitle,
      cardSubtitle: s.cardSubtitle,
      cardSkeleton: s.cardSkeleton,
      activeGroupCount: s.activeGroupCount,
      pickableGroupCount: s.pickableGroupCount,
      placementSource: s.placementSource
    }
  }

  async waitFor(what: string, predicate: (s: TestSnapshot) => boolean, timeoutMs = STATE_TIMEOUT_MS): Promise<TestSnapshot> {
    await waitUntil(
      () => predicate(this.snap()),
      timeoutMs,
      () => `${what}; snapshot=${JSON.stringify(this.summary())}`
    )
    return this.snap()
  }

  /** Lens start: hooks installed, controllers wired, floor measured by World Query, still PLACING. */
  async waitForCleanPlacing(): Promise<TestSnapshot> {
    await waitUntil(() => !!getAnatomyLabTestApi(), 3000, () => "TestHooks global never appeared")
    return this.waitFor(
      "PLACING with a measured floor",
      (s) => s.state === "PLACING" && s.measuredFloorY !== null,
      2500
    )
  }

  // ---- Real interactions ------------------------------------------------------------

  /**
   * Waits for floor placement to complete (PLACING -> COMPARING).
   *
   * LEAF 4.0's simulated hand cannot raise IK's interactor-level empty-space pinch in Preview (IK
   * only reports a hand Pinch while its hand-ray targeting intent is active, which the simulated
   * pose does not produce), so the floor click itself is verified separately with a live Preview
   * click. Here placement comes from PlacementController's documented editor path: the guide sits
   * on the World Query floor and confirms after `fallbackDelaySec` (source "fallback_auto"). The
   * same confirmAt() path anchors the skeletons for every source.
   */
  async waitForPlacement(): Promise<TestSnapshot> {
    const s = await this.waitFor("COMPARING after placement", (x) => x.state === "COMPARING", PLACEMENT_TIMEOUT_MS)
    expect(PLACEMENT_SOURCES.indexOf(s.placementSource ?? "") >= 0, `valid placement source (${s.placementSource})`).toBe(true)
    expect(s.measuredFloorY === null, "placed on a measured World Query floor").toBe(false)
    this.log("placed", {source: s.placementSource, anchorWorld: s.anchorWorldPosition.map((v) => Math.round(v * 10) / 10)})
    return s
  }

  /** Pinches a real UIKit button (Btn_*) found by its stable scene name. */
  async press(buttonName: string): Promise<void> {
    const wait = this.lastPressMs + PRESS_SPACING_MS - getTime() * 1000
    if (wait > 0) await sleep(wait)
    const obj = findSceneObjectByName(buttonName)
    if (!obj) throw new Error(`button ${buttonName} not found in the scene`)
    expect(obj.isEnabledInHierarchy, `${buttonName} must be visible before it is pressed`).toBe(true)
    const interactable = obj.getComponent(Interactable.getTypeName()) as Interactable | null
    if (!interactable) throw new Error(`button ${buttonName} has no Interactable`)
    await this.hand.trigger(interactable)
    this.lastPressMs = getTime() * 1000
  }

  /** Pinches a bone group on one skeleton, aiming at the `grp_*_hit` target TestHooks reports. */
  async pinchGroup(groupId: string, skeleton: SexKey): Promise<GroupTarget> {
    const target = this.api.getGroupTarget(groupId, skeleton)
    if (!target) throw new Error(`no group target for ${groupId} on ${skeleton}`)
    expect(target.enabled, `${target.rootName}/${target.hitName} must be enabled`).toBe(true)
    const root = findSceneObjectByName(target.rootName)
    if (!root) throw new Error(`skeleton root ${target.rootName} not found`)
    const hit = findByUniqueId(root, target.uniqueId)
    if (!hit) throw new Error(`hit target ${target.hitName} (${target.uniqueId}) not under ${target.rootName}`)
    const interactable = hit.getComponent(Interactable.getTypeName()) as Interactable | null
    if (!interactable) throw new Error(`${target.hitName} has no Interactable`)
    this.log("pinch group", {root: target.rootName, hit: target.hitName, anchorWorld: target.anchorWorld})
    await this.hand.trigger(interactable)
    return target
  }

  /** Regions -> <region> -> Isolate, through the real dock and Regions panel buttons. */
  async isolateRegion(regionId: string): Promise<TestSnapshot> {
    await this.press("Btn_Regions")
    await this.waitFor("Regions panel open", (s) => s.regionsPanelOpen)
    await this.press(`Btn_${regionId}`)
    await this.waitFor(`region ${regionId} active`, (s) => s.activeRegionId === regionId && s.state === "REGION_FILTER")
    await this.press("Btn_Isolate")
    return this.waitFor("isolate applied", (s) => s.filterStyle === "isolate" && !s.regionsPanelOpen)
  }

  // ---- Shared assertions ------------------------------------------------------------

  expectCleanPlacing(s: TestSnapshot, from: string): void {
    expect(s.state, `${from}: state`).toBe("PLACING")
    expect(s.activeRegionId, `${from}: no active region`).toBe(null)
    expect(s.selectedGroupId, `${from}: no selection`).toBe(null)
    expect(s.visibleCardCount, `${from}: no card`).toBe(0)
    expect(s.highlightedNodes.length, `${from}: no highlight`).toBe(0)
    expect(s.activeRoots, `${from}: skeletons hidden while placing`).toEqual([])
    expect(s.mode, `${from}: default mode`).toBe("side_by_side")
  }

  expectFullComparing(s: TestSnapshot, from: string): void {
    expect(s.state, `${from}: state`).toBe("COMPARING")
    expect(s.mode, `${from}: mode`).toBe("side_by_side")
    expect(s.activeRoots, `${from}: activeRoots`).toEqual([MALE_ROOT, FEMALE_ROOT])
    expect(s.activeGroupCount, `${from}: all groups shown`).toBe(TOTAL_GROUPS)
    expect(s.pickableGroupCount, `${from}: all non-list units pickable`).toBe(TOTAL_PICKABLE)
    expect(s.visibleCardCount, `${from}: no card`).toBe(0)
    expect(s.highlightedNodes.length, `${from}: no highlight`).toBe(0)
  }
}

export function sorted(list: string[]): string[] {
  return list.slice().sort()
}

function findByUniqueId(root: SceneObject, uniqueId: string): SceneObject | null {
  if (root.uniqueIdentifier === uniqueId) return root
  for (let i = 0; i < root.getChildrenCount(); i++) {
    const found = findByUniqueId(root.getChild(i), uniqueId)
    if (found) return found
  }
  return null
}
