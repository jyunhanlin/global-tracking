import type { Tracker, TrackerConfig } from '../core/types'
import { createTracker } from '../core/tracker'
import { reactAdapter } from './adapter'

/** Creates a tracker that reads React fibers for componentName, targetProps and handler detection. */
export function init(config?: TrackerConfig): Tracker {
  return createTracker(config, reactAdapter)
}

export type {
  Tracker,
  TrackerConfig,
  TrackEvent,
  ListenerOptions,
  SchedulingOptions,
  TrackCallback,
} from '../core/types'
