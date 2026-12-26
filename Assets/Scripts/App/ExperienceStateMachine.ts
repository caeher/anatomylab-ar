import {
  AppCommand,
  contextsEqual,
  createInitialContext,
  deriveState,
  ExperienceContext,
  ExperienceState,
  FilterStyle,
  GroupVisibilityPredicate,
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

  constructor(private readonly log: (msg: string) => void = (m) => print(m)) {}

  // ---- Queries -----------------------------------------------------------

  getState(): ExperienceState {
    return deriveState(this.context)
  }

  /** Returns a copy; callers cannot mutate internal state. */
  getContext(): ExperienceContext {
    return {...this.context}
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
    const next = reduceContext(previousContext, command, this.groupVisibility)
    if (contextsEqual(previousContext, next)) {
      return
    }
    this.context = next
    const previousState = deriveState(previousContext)
    const state = deriveState(next)
    this.log(
      `[AnatomyLab] ${command.type}: ${previousState} -> ${state} ` +
        `(mode=${next.mode}, region=${next.regionId ?? "none"}, selection=${next.selectedGroupId ?? "none"})`
    )
    const change: StateChange = {
      state,
      previousState,
      context: {...next},
      previousContext: {...previousContext},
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
