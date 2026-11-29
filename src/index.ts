import type { Tracker, TrackerConfig } from './core/types'
import { createTracker } from './core/tracker'

/** Creates a tracker without a framework adapter: componentName and targetProps are always null. */
export function init(config?: TrackerConfig): Tracker {
  return createTracker(config)
}

export type {
  Tracker,
  TrackerConfig,
  TrackEvent,
  ListenerOptions,
  SchedulingOptions,
  TrackCallback,
} from './core/types'
