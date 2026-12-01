import type { Tracker, TrackerConfig } from './core/types'
import type { Adapter } from './core/adapter'
import { createTracker } from './core/tracker'

/**
 * Creates a tracker. With no adapter, componentName and targetProps are always
 * null, and an element is interactive by tag or ARIA role only. Pass an
 * adapter to get them from another UI framework; see Adapter for its rules.
 */
export function init(config?: TrackerConfig, adapter?: Adapter): Tracker {
  return createTracker(config, adapter)
}

export type { Adapter } from './core/adapter'
export type {
  Tracker,
  TrackerConfig,
  TrackEvent,
  ListenerOptions,
  SchedulingOptions,
  TrackCallback,
} from './core/types'
