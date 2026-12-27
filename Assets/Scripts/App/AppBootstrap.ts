import {AnatomyCatalogService} from "../Data/AnatomyCatalogService"
import {SexKey} from "../Data/AnatomyCatalogTypes"
import {PlacementController} from "../Placement/PlacementController"
import {RegionAndSelectionController} from "../Skeleton/RegionAndSelectionController"
import {SkeletonManager} from "../Skeleton/SkeletonManager"
import {ControlDock} from "../UI/ControlDock"
import {SpatialUIPresenter} from "../UI/SpatialUIPresenter"
import {UIPressGuard} from "../UI/UIPressGuard"
import {ExperienceStateMachine} from "./ExperienceStateMachine"
import {ExperienceSnapshot, FilterStyle, SkeletonMode} from "./ExperienceTypes"

/** Where to aim a real pinch/click at one group on one skeleton (deterministic LEAF targeting). */
export interface GroupTarget {
  groupId: string
  skeleton: SexKey
  nodeName: string
  /** uniqueIdentifier of the "<groupId>_hit" child that carries the Interactable (aim pinches here). */
  uniqueId: string
  hitName: string
  enabled: boolean
  /** World position of the group's catalog anchor (cm). */
  anchorWorld: [number, number, number]
}

/**
 * Global handle for LEAF TestHooks. Reading is free; scenarios should drive the real dock
 * buttons and pinches. The `actions` exist for scripted setup only; the query helpers never
 * mutate state.
 */
export interface AnatomyLabAppApi {
  readonly version: string
  stateMachine: ExperienceStateMachine
  getSnapshot(): ExperienceSnapshot
  /** Group IDs shown by a region filter (primary members + alsoShownInRegionIds). */
  getRegionGroupIds(regionId: string): string[]
  /** All 9 region IDs in catalog order. */
  getRegionIds(): string[]
  getGroupTarget(groupId: string, skeleton: SexKey): GroupTarget | null
  /** Stable scene names of the UI controls LEAF should press. */
  getButtonNames(): string[]
  actions: {
    confirmPlacement(): boolean
    placeAtFallback(): boolean
    setMode(mode: SkeletonMode): void
    selectGroup(groupId: string): void
    clearSelection(): void
    setRegionFilter(regionId: string | null, style?: FilterStyle): void
    reset(): void
  }
}

declare global {
  // eslint-disable-next-line no-var
  var __anatomyLabApp: AnatomyLabAppApi | undefined
}

/**
 * Composition root on AnatomyLabRoot: creates the ExperienceStateMachine and hands it to each
 * controller. Controllers never reference each other; they react to state changes.
 */
@component
export class AppBootstrap extends BaseScriptComponent {
  @input placement: PlacementController
  @input skeletons: SkeletonManager
  @input dock: ControlDock
  @input selection: RegionAndSelectionController
  @input presenter: SpatialUIPresenter

  @input
  @hint("Print a compact state snapshot after every state change (diagnostics / LEAF logs)")
  logSnapshots: boolean = true

  private stateMachine: ExperienceStateMachine = new ExperienceStateMachine()

  onAwake(): void {
    UIPressGuard.reset()
    this.exposeGlobal()
    // Peers finish their own onAwake before OnStart; wire them there (IK listeners bind at OnStart).
    this.createEvent("OnStartEvent").bind(() => this.wire())
    this.createEvent("OnDestroyEvent").bind(() => {
      if (globalThis.__anatomyLabApp && globalThis.__anatomyLabApp.stateMachine === this.stateMachine) {
        globalThis.__anatomyLabApp = undefined
      }
    })
  }

  getStateMachine(): ExperienceStateMachine {
    return this.stateMachine
  }

  private wire(): void {
    const missing: string[] = []
    if (!this.skeletons) missing.push("skeletons")
    if (!this.placement) missing.push("placement")
    if (!this.dock) missing.push("dock")
    if (!this.selection) missing.push("selection")
    if (!this.presenter) missing.push("presenter")
    if (missing.length > 0) {
      print(`[AppBootstrap] ERROR: missing inputs: ${missing.join(", ")}`)
      return
    }
    // Selection first: it indexes groups and adds colliders while both skeletons are still enabled.
    this.selection.init(this.stateMachine)
    // Skeletons next: they measure real mesh bounds before PLACING hides them.
    this.skeletons.init(this.stateMachine)
    this.placement.init(this.stateMachine)
    this.dock.init(this.stateMachine)
    this.presenter.init(this.stateMachine)
    this.stateMachine.onChange(() => this.scheduleSnapshotLog())
    print(`[AppBootstrap] ready; state=${this.stateMachine.getState()}`)
  }

  /** Logs the snapshot one frame after a change, once every controller has applied it. */
  private scheduleSnapshotLog(): void {
    if (!this.logSnapshots) return
    const e = this.createEvent("DelayedCallbackEvent")
    e.bind(() => {
      const s = this.snapshot()
      print(
        "[AnatomyLab] SNAPSHOT " +
          JSON.stringify({
            state: s.state,
            mode: s.mode,
            activeRegionId: s.activeRegionId,
            filterStyle: s.filterStyle,
            selectedGroupId: s.selectedGroupId,
            activeRoots: s.activeRoots,
            activeGroupIds: s.activeGroupIds.length <= 10 ? s.activeGroupIds : s.activeGroupIds.length,
            interactiveGroupIds:
              s.interactiveGroupIds.length <= 10 ? s.interactiveGroupIds : s.interactiveGroupIds.length,
            highlightedNodePaths: s.highlightedNodePaths,
            visibleCardCount: s.visibleCardCount,
            cardTitle: s.cardTitle,
            cardSubtitle: s.cardSubtitle,
            cardSkeleton: s.cardSkeleton,
            regionsPanelOpen: s.regionsPanelOpen,
            dockVisible: s.dockVisible,
            anchorScale: s.anchorScale,
            heightsCm: s.heightsCm,
            floorYcm: s.floorYcm
          })
      )
    })
    e.reset(0.05)
  }

  private exposeGlobal(): void {
    const sm = this.stateMachine
    const api: AnatomyLabAppApi = {
      version: "m3",
      stateMachine: sm,
      getSnapshot: () => this.snapshot(),
      getRegionGroupIds: (regionId) => AnatomyCatalogService.getGroupsForRegion(regionId).map((g) => g.groupId),
      getRegionIds: () => AnatomyCatalogService.getRegions().map((r) => r.id),
      getGroupTarget: (groupId, skeleton) => this.groupTarget(groupId, skeleton),
      getButtonNames: () => [
        "Btn_SideBySide",
        "Btn_Male",
        "Btn_Female",
        "Btn_Regions",
        "Btn_Reset",
        "Btn_Isolate",
        "Btn_FullBody",
        "Btn_RegionsDone",
        "Btn_CardClose",
        ...AnatomyCatalogService.getRegions().map((r) => `Btn_${r.id}`)
      ],
      actions: {
        confirmPlacement: () => (this.placement ? this.placement.placeAtFallback() : false),
        placeAtFallback: () => (this.placement ? this.placement.placeAtFallback() : false),
        setMode: (mode) => sm.setMode(mode),
        selectGroup: (groupId) => sm.selectGroup(groupId),
        clearSelection: () => sm.clearSelection(),
        setRegionFilter: (regionId, style) => sm.setRegionFilter(regionId, style),
        reset: () => sm.reset()
      }
    }
    globalThis.__anatomyLabApp = api
  }

  private groupTarget(groupId: string, skeleton: SexKey): GroupTarget | null {
    if (!this.selection) return null
    const node = this.selection.getGroupNode(groupId, skeleton)
    const hit = this.selection.getGroupHitTarget(groupId, skeleton)
    const anchor = this.selection.getAnchorWorld(groupId, skeleton)
    if (!node || !hit || !anchor) return null
    return {
      groupId,
      skeleton,
      nodeName: node.name,
      uniqueId: hit.uniqueIdentifier,
      hitName: hit.name,
      enabled: hit.isEnabledInHierarchy,
      anchorWorld: [anchor.x, anchor.y, anchor.z]
    }
  }

  private snapshot(): ExperienceSnapshot {
    const placement = this.placement
    const skeletons = this.skeletons
    const selection = this.selection
    const presenter = this.presenter
    const context = this.stateMachine.getContext()
    return {
      state: this.stateMachine.getState(),
      context,
      mode: context.mode,
      activeRegionId: context.regionId,
      filterStyle: context.filterStyle,
      selectedGroupId: context.selectedGroupId,
      anchorScale: placement ? placement.getAnchorScale() : [0, 0, 0],
      anchorWorldPosition: placement ? placement.getAnchorWorldPosition() : [0, 0, 0],
      anchorYawDeg: placement ? placement.getAnchorYawDeg() : 0,
      heightsCm: skeletons ? skeletons.getHeightsCm() : {male: 0, female: 0},
      floorYcm: skeletons ? skeletons.getFloorYcm() : {male: 0, female: 0},
      activeRoots: skeletons ? skeletons.getActiveRoots() : [],
      rootLocalX: skeletons ? skeletons.getRootLocalX() : {male: 0, female: 0},
      highlightedNodes: selection ? selection.getHighlightedNodes() : [],
      highlightedNodePaths: selection ? selection.getHighlightedNodePaths() : [],
      activeGroupIds: selection ? selection.getActiveGroupIds() : [],
      interactiveGroupIds: selection ? selection.getInteractiveGroupIds() : [],
      visibleCardCount: presenter ? presenter.getVisibleCardCount() : 0,
      cardTitle: presenter ? presenter.getCardTitle() : null,
      cardSubtitle: presenter ? presenter.getCardSubtitle() : null,
      cardSkeleton: presenter ? presenter.getCardSex() : null,
      regionsPanelOpen: presenter ? presenter.isRegionsPanelOpen() : false,
      dockVisible: this.dock ? this.dock.isVisible() : false,
      placementSource: placement?.getLastPlacement()?.source ?? null,
      measuredFloorY: placement ? placement.getMeasuredFloorY() : null
    }
  }
}
