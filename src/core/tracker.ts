import type { Tracker, TrackerConfig, TrackCallback, ListenerOptions, TrackEvent } from './types'
import { type Adapter, completeAdapter, noAdapter } from './adapter'
import { findTargetElement } from './filter-engine'
import { createRegistry } from './registry'

export function createTracker(config?: TrackerConfig, adapter: Adapter = noAdapter): Tracker {
  const enabled = config?.enabled ?? true
  const ignoreSelectors = config?.ignoreSelectors ?? []
  const debug = config?.debug ?? false

  if (!enabled) {
    return {
      on: () => () => {},
      getLastEvent: () => null,
      destroy: () => {},
    }
  }

  const adapterWithDefaults = completeAdapter(adapter)
  let lastEvent: TrackEvent | null = null
  let destroyed = false

  function toTrackEvent(domEvent: Event): TrackEvent | null {
    const target = domEvent.target
    if (!(target instanceof Element)) return null

    const targetElement = findTargetElement({
      target,
      ignoreSelectors,
      eventType: domEvent.type,
      adapter: adapterWithDefaults,
    })
    if (targetElement === null) return null

    return {
      nativeEvent: domEvent,
      targetElement,
      componentName: adapterWithDefaults.getComponentName(targetElement),
      targetProps: adapterWithDefaults.getProps(targetElement),
    }
  }

  // One handler serves every event type: the registry matches event.type itself.
  const handler = (domEvent: Event): void => {
    const trackEvent = toTrackEvent(domEvent)
    if (trackEvent === null) return

    // Set before the callbacks run: inside a callback, the last event is the
    // event that the callback got, or a newer one.
    lastEvent = trackEvent
    registry.invoke(trackEvent)
    if (debug) {
      console.debug('[global-tracking]', trackEvent)
    }
  }

  // document has a capture listener for an event type only while the registry
  // holds a callback for it. The registry owns that rule and reports each change.
  const registry = createRegistry(
    { debounce: config?.debounce, throttle: config?.throttle, idle: config?.idle },
    {
      onEventTypeAdded: (eventType) => document.addEventListener(eventType, handler, true),
      onEventTypeRemoved: (eventType) => document.removeEventListener(eventType, handler, true),
    },
  )

  return {
    on(eventType: string, callback: TrackCallback, options?: ListenerOptions): () => void {
      if (destroyed) return () => {}
      return registry.add(eventType, callback, options ?? {})
    },

    getLastEvent() {
      return lastEvent
    },

    destroy(): void {
      if (destroyed) return
      destroyed = true
      lastEvent = null
      registry.clear()
    },
  }
}
