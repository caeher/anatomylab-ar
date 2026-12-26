import {PlacementController} from "../Placement/PlacementController"
import {SkeletonManager} from "../Skeleton/SkeletonManager"
import {ControlDock} from "../UI/ControlDock"
import {ExperienceStateMachine} from "./ExperienceStateMachine"
import {ExperienceSnapshot, FilterStyle, SkeletonMode} from "./ExperienceTypes"

/**
 * Global handle for LEAF TestHooks (Milestone 4). Reading is free; the action helpers exist for
 * scripted setup only — scenarios should drive the real dock buttons and pinches.
 */
export interface AnatomyLabAppApi {
  readonly version: string
  stateMachine: ExperienceStateMachine
  getSnapshot(): ExperienceSnapshot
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

  private stateMachine: ExperienceStateMachine = new ExperienceStateMachine()

  onAwake(): void {
    this.exposeGlobal()
    // Peers finish their own onAwake before OnStart; wire them there.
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
    if (missing.length > 0) {
      print(`[AppBootstrap] ERROR: missing inputs: ${missing.join(", ")}`)
      return
    }
    // Skeletons first: they measure real mesh bounds before PLACING hides them.
    this.skeletons.init(this.stateMachine)
    this.placement.init(this.stateMachine)
    this.dock.init(this.stateMachine)
    print(`[AppBootstrap] ready; state=${this.stateMachine.getState()}`)
  }

  private exposeGlobal(): void {
    const sm = this.stateMachine
    const api: AnatomyLabAppApi = {
      version: "m2",
      stateMachine: sm,
      getSnapshot: () => this.snapshot(),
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

  private snapshot(): ExperienceSnapshot {
    const placement = this.placement
    const skeletons = this.skeletons
    return {
      state: this.stateMachine.getState(),
      context: this.stateMachine.getContext(),
      anchorScale: placement ? placement.getAnchorScale() : [0, 0, 0],
      anchorWorldPosition: placement ? placement.getAnchorWorldPosition() : [0, 0, 0],
      anchorYawDeg: placement ? placement.getAnchorYawDeg() : 0,
      heightsCm: skeletons ? skeletons.getHeightsCm() : {male: 0, female: 0},
      floorYcm: skeletons ? skeletons.getFloorYcm() : {male: 0, female: 0},
      activeRoots: skeletons ? skeletons.getActiveRoots() : [],
      rootLocalX: skeletons ? skeletons.getRootLocalX() : {male: 0, female: 0},
      highlightedNodes: [], // Milestone 3
      visibleCardCount: 0, // Milestone 3
      dockVisible: this.dock ? this.dock.isVisible() : false,
      placementSource: placement?.getLastPlacement()?.source ?? null,
      measuredFloorY: placement ? placement.getMeasuredFloorY() : null
    }
  }
}
