// === Public Types ===

/**
 * Scheduling for listener callbacks. Values are milliseconds. An option is on
 * only when its value is a finite number greater than 0: 0, a negative number,
 * NaN and Infinity turn it off. When more than one option is on, priority is
 * debounce > throttle > idle.
 */
export interface SchedulingOptions {
  readonly debounce?: number
  readonly throttle?: number
  readonly idle?: number
}

export interface TrackerConfig extends SchedulingOptions {
  readonly enabled?: boolean
  readonly ignoreSelectors?: readonly string[]
  readonly debug?: boolean
}

export interface Tracker {
  on(eventType: string, callback: TrackCallback, options?: ListenerOptions): () => void
  getLastEvent(): TrackEvent | null
  destroy(): void
}

export interface ListenerOptions extends SchedulingOptions {
  readonly once?: boolean
  readonly selector?: string
}

export interface TrackEvent {
  readonly nativeEvent: Event
  readonly targetElement: Element
  /** Nearest framework component that rendered targetElement. Null in the core entry with no adapter. */
  readonly componentName: string | null
  /** Props the framework passed to targetElement itself. Null in the core entry with no adapter. */
  readonly targetProps: Readonly<Record<string, unknown>> | null
}

export type TrackCallback = (event: TrackEvent) => void
