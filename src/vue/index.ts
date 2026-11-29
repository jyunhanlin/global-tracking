import type { Tracker, TrackerConfig } from '../core/types'
import { createTracker } from '../core/tracker'
import { createVueAdapter } from './adapter'

/** Creates a tracker that reads the Vue vnode tree for componentName, targetProps and listener detection. */
export function init(config?: TrackerConfig): Tracker {
  // The adapter holds an index, so each tracker gets its own.
  return createTracker(config, createVueAdapter())
}

export type {
  Tracker,
  TrackerConfig,
  TrackEvent,
  ListenerOptions,
  SchedulingOptions,
  TrackCallback,
} from '../core/types'
