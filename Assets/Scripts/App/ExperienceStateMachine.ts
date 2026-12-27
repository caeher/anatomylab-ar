import {
  AppCommand,
  contextsEqual,
  createInitialContext,
  deriveState,
  ExperienceContext,
  ExperienceState,
  FilterStyle,
  GroupVisibilityPredicate,
  MovementLookup,
  reduceContext,
  SkeletonMode
} from "./ExperienceTypes"

export interface StateChange {
  state: ExperienceState
  previousState: ExperienceState
  context: Readonly<ExperienceContext>
  previousContext: Readonly<ExperienceContext>
  command: AppCommand
}

export type StateListener = (change: StateChange) => void

/**
 * Centralized, deterministic state machine. Controllers never call each other; they issue
 * commands here and react to `onChange` (docs/architecture.md §2.3).
 *
 * Plain class (not a component): owned by AppBootstrap.
 */
export class ExperienceStateMachine {
  private context: ExperienceContext = createInitialContext()
  private listeners: StateListener[] = []
  private dispatching = false
  private queue: AppCommand[] = []
  private groupVisibility: GroupVisibilityPredicate | undefined
  private movementLookup: MovementLookup | undefined

  constructor(private readonly log: (msg: string) => void = (m) => print(m)) {}

  // ---- Queries -----------------------------------------------------------

  getState(): ExperienceState {
    return deriveState(this.context)
  }

  /** Returns a copy; callers cannot mutate internal state. */
  getContext(): ExperienceContext {
    return copyContext(this.context)
  }

  isPlaced(): boolean {
    return this.context.placed
  }

  // ---- Listeners ---------------------------------------------------------

  /** Subscribe to changes. Returns an unsubscribe function. */
  onChange(listener: StateListener): () => void {
    this.listeners.push(listener)
    return () => {
      const i = this.listeners.indexOf(listener)
      if (i >= 0) this.listeners.splice(i, 1)
    }
  }

  /** Milestone 3 hook: catalog-backed region membership. */
  setGroupVisibilityPredicate(predicate: GroupVisibilityPredicate | undefined): void {
    this.groupVisibility = predicate
  }

  /** v2 (§8.11): catalog-backed movements per unit / set, used by SELECT_GROUP and SELECT_MOTION. */
  setMovementLookup(lookup: MovementLookup | undefined): void {
    this.movementLookup = lookup
  }

  // ---- Commands ----------------------------------------------------------

  confirmPlacement(): void {
    this.dispatch({type: "CONFIRM_PLACEMENT"})
  }

  setMode(mode: SkeletonMode): void {
    this.dispatch({type: "SET_MODE", mode})
  }

  selectGroup(groupId: string): void {
    this.dispatch({type: "SELECT_GROUP", groupId})
  }

  clearSelection(): void {
    this.dispatch({type: "CLEAR_SELECTION"})
  }

  setRegionFilter(regionId: string | null, style?: FilterStyle): void {
    this.dispatch({type: "SET_REGION", regionId, style})
  }

  reset(): void {
    this.dispatch({type: "RESET"})
  }

  /** Back to PLACING keeping the mode (§2.4); immediate rest pose. */
  move(): void {
    this.dispatch({type: "MOVE"})
  }

  // ---- Articulation (§8.11) ----------------------------------------------

  selectMotion(movementId: string): void {
    this.dispatch({type: "SELECT_MOTION", movementId})
  }

  playMotion(): void {
    this.dispatch({type: "PLAY_MOTION"})
  }

  pauseMotion(): void {
    this.dispatch({type: "PAUSE_MOTION"})
  }

  stepMotion(direction: 1 | -1): void {
    this.dispatch({type: "STEP_MOTION", direction})
  }

  resetPose(): void {
    this.dispatch({type: "RESET_POSE"})
  }

  /**
   * Applies a command. Re-entrant dispatches issued from listeners are queued and applied
   * in order after the current notification round, so transitions stay deterministic.
   */
  dispatch(command: AppCommand): void {
    this.queue.push(command)
    if (this.dispatching) return
    this.dispatching = true
    try {
      while (this.queue.length > 0) {
        const cmd = this.queue.shift() as AppCommand
        this.apply(cmd)
      }
    } finally {
      this.dispatching = false
    }
  }

  private apply(command: AppCommand): void {
    const previousContext = this.context
    const next = reduceContext(previousContext, command, this.groupVisibility, this.movementLookup)
    if (contextsEqual(previousContext, next)) {
      return
    }
    this.context = next
    const previousState = deriveState(previousContext)
    const state = deriveState(next)
    this.log(
      `[AnatomyLab] ${command.type}: ${previousState} -> ${state} ` +
        `(mode=${next.mode}, region=${next.regionId ?? "none"}, selection=${next.selectedGroupId ?? "none"}, ` +
        `motion=${next.motion.movementId ?? "none"}/${next.motion.playback}, step#${next.motion.stepSeq}` +
        `${next.motion.stepSeq !== previousContext.motion.stepSeq ? (next.motion.stepDir > 0 ? "+" : "-") : ""}, ` +
        `posed=${next.posed}, reset#${next.poseResetSeq})`
    )
    const change: StateChange = {
      state,
      previousState,
      context: copyContext(next),
      previousContext: copyContext(previousContext),
      command
    }
    // Snapshot the list so (un)subscribing inside a listener is safe.
    for (const listener of this.listeners.slice()) {
      try {
        listener(change)
      } catch (e) {
        this.log(`[AnatomyLab] ERROR in state listener: ${e}`)
      }
    }
  }
}

function copyContext(c: ExperienceContext): ExperienceContext {
  return {...c, motion: {...c.motion}}
}
