import {AnatomyCatalogService} from "../Data/AnatomyCatalogService"
import {SexKey} from "../Data/AnatomyCatalogTypes"
import {PlacementController} from "../Placement/PlacementController"
import {ArticulationController} from "../Skeleton/ArticulationController"
import {RegionAndSelectionController} from "../Skeleton/RegionAndSelectionController"
import {SkeletonManager} from "../Skeleton/SkeletonManager"
import {ControlDock} from "../UI/ControlDock"
import {SpatialUIPresenter} from "../UI/SpatialUIPresenter"
import {UIPressGuard} from "../UI/UIPressGuard"
import {GroupTarget, SceneNodeNames, TestHooks} from "../Testing/TestHooks"
import {ExperienceStateMachine} from "./ExperienceStateMachine"
import {ExperienceContext, ExperienceSnapshot} from "./ExperienceTypes"
import {formatMotionValue} from "../Skeleton/PoseMath"

/**
 * Composition root on AnatomyLabRoot: creates the ExperienceStateMachine and hands it to each
 * controller. Controllers never reference each other; they react to state changes.
 * Installs the read-only LEAF TestHooks (no commands, no state machine) on the global.
 */
@component
export class AppBootstrap extends BaseScriptComponent {
  @input placement: PlacementController
  @input skeletons: SkeletonManager
  @input dock: ControlDock
  @input selection: RegionAndSelectionController
  @input presenter: SpatialUIPresenter

  @input
  @hint("Joint articulation (B4): pivots, play / step / Reset Pose on both skeletons")
  articulation: ArticulationController

  @input
  @hint("Print a compact state snapshot after every state change (diagnostics / LEAF logs)")
  logSnapshots: boolean = true

  private stateMachine: ExperienceStateMachine = new ExperienceStateMachine()

  /** Read-only LEAF hooks on `globalThis.__anatomyLabApp` (architecture §3.5). */
  private testHooks: TestHooks = new TestHooks({
    readSnapshot: () => this.snapshot(),
    readGroupTarget: (groupId, skeleton) => this.groupTarget(groupId, skeleton),
    readSceneNodeNames: () => this.sceneNodeNames(),
    readRegionIds: () => AnatomyCatalogService.getRegions().map((r) => r.id),
    readRegionGroupIds: (regionId) => AnatomyCatalogService.getGroupsForRegion(regionId).map((g) => g.groupId),
    readUnitWorldAnchor: (groupId, skeleton) => {
      const a = this.selection ? this.selection.getAnchorWorld(groupId, skeleton) : null
      return a ? [a.x, a.y, a.z] : null
    }
  })

  onAwake(): void {
    UIPressGuard.reset()
    this.testHooks.install()
    // Peers finish their own onAwake before OnStart; wire them there (IK listeners bind at OnStart).
    this.createEvent("OnStartEvent").bind(() => this.wire())
    this.createEvent("OnDestroyEvent").bind(() => this.testHooks.uninstall())
  }

  private wire(): void {
    const missing: string[] = []
    if (!this.skeletons) missing.push("skeletons")
    if (!this.placement) missing.push("placement")
    if (!this.dock) missing.push("dock")
    if (!this.selection) missing.push("selection")
    if (!this.presenter) missing.push("presenter")
    if (!this.articulation) missing.push("articulation")
    if (missing.length > 0) {
      print(`[AppBootstrap] ERROR: missing inputs: ${missing.join(", ")}`)
      return
    }
    // Selection first: it indexes groups and adds colliders while both skeletons are still enabled.
    this.selection.init(this.stateMachine)
    // Skeletons next: they measure real mesh bounds before PLACING hides them.
    this.skeletons.init(this.stateMachine)
    // Articulation saves the rest transforms of both skeletons' pivots while still at rest, and
    // gates SkeletonManager's height / floor measure to the rest pose (§8.11).
    this.articulation.init(this.stateMachine, this.selection)
    const articulation = this.articulation
    this.skeletons.setRestPosePredicate(() => articulation.isAtRest())
    this.placement.init(this.stateMachine)
    this.dock.init(this.stateMachine)
    this.presenter.init(this.stateMachine, this.articulation)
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
            studyText: s.studyText,
            dockVisible: s.dockVisible,
            anchorScale: s.anchorScale,
            heightsCm: s.heightsCm,
            floorYcm: s.floorYcm,
            indexedUnits: s.indexedUnits,
            indexedPivots: s.indexedPivots,
            missingUnitIds: s.missingUnitIds.length,
            activeDrawBatches: s.activeDrawBatches,
            motion: {id: s.motion.movementId, playback: s.motion.playback, value: s.motion.value, label: s.motion.label},
            posed: s.posed,
            poseResetSeq: s.poseResetSeq,
            maxJointErrorDeg: Math.round(s.maxJointErrorDeg * 1000) / 1000,
            maxSexAngleDiffDeg: Math.round(s.maxSexAngleDiffDeg * 10000) / 10000,
            posedPivots: Object.keys(s.pivotAnglesDeg).length,
            unbatched: s.articulation.unbatchedSegments,
            revealHidden: s.revealHiddenIds.length,
            partsPanel: s.partsPanel.open ? {level: s.partsPanel.level, title: s.partsPanel.title, items: s.partsPanel.items.length} : false,
            card: {motion: s.card.motionLabel, buttons: s.card.motionButtons, nav: s.card.navVisible},
            dockResetPose: s.dockResetPoseVisible
          })
      )
    })
    e.reset(0.05)
  }

  private sceneNodeNames(): SceneNodeNames {
    const name = (o: SceneObject | null | undefined) => (o ? o.name : "")
    const buttons = [
      this.dock?.btnSideBySide,
      this.dock?.btnMale,
      this.dock?.btnFemale,
      this.dock?.btnRegions,
      this.dock?.btnBones,
      this.dock?.btnReset,
      this.dock?.btnResetPose,
      this.presenter?.btnIsolate,
      this.presenter?.btnFullBody,
      this.presenter?.btnRegionsDone,
      this.presenter?.infoCard?.btnClose
    ].map(name)
    for (const r of AnatomyCatalogService.getRegions()) buttons.push(`Btn_${r.id}`)
    if (this.presenter) for (const b of this.presenter.getButtonNames()) if (buttons.indexOf(b) < 0) buttons.push(b)
    return {
      floorAnchor: name(this.placement?.floorAnchor),
      placementGuide: name(this.placement?.reticleRoot),
      dock: name(this.dock?.dockRoot),
      regionsPanel: name(this.presenter?.regionsPanel),
      infoCard: name(this.presenter?.infoCard?.cardRoot),
      partsPanel: name(this.presenter?.partsPanel?.panelRoot),
      skeletonRoots: {male: name(this.skeletons?.maleRoot), female: name(this.skeletons?.femaleRoot)},
      buttons: buttons.filter((b) => b.length > 0)
    }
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
      rootName: this.selection.getSkeletonRoot(skeleton).name,
      nodeName: node.name,
      uniqueId: hit.uniqueIdentifier,
      hitName: hit.name,
      enabled: hit.isEnabledInHierarchy,
      anchorWorld: [anchor.x, anchor.y, anchor.z]
    }
  }

  /** §8.13 articulation / reachability fields, all read-only. */
  private articulationSnapshot(context: ExperienceContext): Pick<
    ExperienceSnapshot,
    | "partsPanel"
    | "motion"
    | "pivotAnglesDeg"
    | "maxJointErrorDeg"
    | "maxJointOffsetCm"
    | "maxSexAngleDiffDeg"
    | "posed"
    | "poseResetSeq"
    | "articulation"
    | "revealHiddenIds"
    | "card"
    | "dockResetPoseVisible"
  > {
    const a = this.articulation
    const presenter = this.presenter
    const id = context.motion.movementId
    const m = id ? AnatomyCatalogService.getMovement(id) : null
    const measured = a ? a.measurePivots() : {anglesDeg: {}, maxErrorDeg: 0, maxOffsetCm: 0, maxSexDiffDeg: 0}
    const value = a && id ? a.getValue(id) : 0
    return {
      partsPanel: presenter
        ? presenter.getPartsPanelSnapshot()
        : {open: false, level: "regions", regionId: null, setId: null, title: "", page: 0, pages: 0, items: [], selectAllVisible: false},
      motion: {
        movementId: id,
        playback: context.motion.playback,
        value,
        effectiveValue: a && id ? a.getEffectiveValue(id) : 0,
        min: m ? m.min : 0,
        max: m ? m.max : 0,
        step: m ? m.step : 0,
        unit: m ? m.unit : null,
        label: m ? formatMotionValue(m, a && id ? a.getEffectiveValue(id) : 0) : null,
        available: context.selectedGroupId ? AnatomyCatalogService.getMovementIdsFor(context.selectedGroupId) : []
      },
      pivotAnglesDeg: measured.anglesDeg,
      maxJointErrorDeg: measured.maxErrorDeg,
      maxJointOffsetCm: measured.maxOffsetCm,
      maxSexAngleDiffDeg: measured.maxSexDiffDeg,
      posed: context.posed,
      poseResetSeq: context.poseResetSeq,
      articulation: {
        ready: a ? a.isReady() : false,
        indexedPivots: a ? a.getIndexedPivotCount() : {male: 0, female: 0},
        activity: a ? a.getActivity() : "idle",
        values: a ? a.getValues() : {},
        unbatchedSegments: a ? a.getUnbatchedSegments() : {male: [], female: []}
      },
      revealHiddenIds: this.selection ? this.selection.getRevealHiddenIds() : [],
      card: presenter
        ? presenter.getCardSnapshot()
        : {
            motionVisible: false,
            fixedNoteVisible: false,
            motionLabel: null,
            motionButtons: [],
            playPauseLabel: null,
            navVisible: false,
            prevUnitId: null,
            nextUnitId: null,
            selectSetVisible: false
          },
      dockResetPoseVisible: this.dock ? this.dock.isResetPoseVisible() : false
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
      studyText: this.dock?.getStudyText() ?? "",
      dockVisible: this.dock ? this.dock.isVisible() : false,
      placementSource: placement?.getLastPlacement()?.source ?? null,
      measuredFloorY: placement ? placement.getMeasuredFloorY() : null,
      indexedUnits: selection ? selection.getIndexedNodeCount() : {male: 0, female: 0},
      indexedPivots: selection ? selection.getIndexedPivotCount() : {male: 0, female: 0},
      missingUnitIds: selection ? selection.getMissingUnitIds() : [],
      activeDrawBatches: selection ? selection.getActiveDrawCalls() : {male: 0, female: 0},
      ...this.articulationSnapshot(context)
    }
  }
}
