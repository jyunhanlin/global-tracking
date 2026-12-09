import type { Tracker, TrackerConfig } from '../core/types'
import { createTracker } from '../core/tracker'
import { createReactAdapter } from './adapter'

/** Creates a tracker that reads React fibers for componentName, targetProps and handler detection. */
export function init(config?: TrackerConfig): Tracker {
  // The adapter caches the fiber property name, so each tracker gets its own.
  return createTracker(config, createReactAdapter())
}

export type {
  Tracker,
  TrackerConfig,
  TrackEvent,
  ListenerOptions,
  SchedulingOptions,
  TrackCallback,
} from '../core/types'
