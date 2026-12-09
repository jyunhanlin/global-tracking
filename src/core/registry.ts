import type { TrackEvent, TrackCallback, ListenerOptions, SchedulingOptions } from './types'
import { type CancellableCallback, scheduleCallback } from './scheduling'
import { safeMatches } from './utils/safe-selector'

interface RegistryEntry {
  readonly eventType: string
  readonly wrappedCallback: CancellableCallback
  readonly options: ListenerOptions
  readonly unsubscribe: () => void
}

export interface Registry {
  add(eventType: string, callback: TrackCallback, options: ListenerOptions): () => void
  invoke(event: TrackEvent): void
  clear(): void
}

/**
 * Tells the owner of the registry when an event type gets its first callback
 * and when it loses its last one, on every path that removes a callback:
 * unsubscribe, `once` and clear().
 */
export interface EventTypeHooks {
  onEventTypeAdded(eventType: string): void
  onEventTypeRemoved(eventType: string): void
}

/**
 * Sends an error to the console and `window.onerror` without stopping the
 * caller. Where there is no reportError, a throw from a timer does the same.
 */
function reportCallbackError(error: unknown): void {
  if (typeof reportError === 'function') {
    reportError(error)
  } else {
    setTimeout(() => {
      throw error
    })
  }
}

export function createRegistry(
  globalScheduling: SchedulingOptions,
  hooks: EventTypeHooks,
): Registry {
  let entries: RegistryEntry[] = []

  function hasCallbacks(eventType: string): boolean {
    return entries.some((e) => e.eventType === eventType)
  }

  function createEntry(
    eventType: string,
    callback: TrackCallback,
    options: ListenerOptions,
  ): RegistryEntry {
    let unsubscribeFn: (() => void) | null = null
    const wrappedCallback = scheduleCallback(callback, options, globalScheduling, () =>
      unsubscribeFn?.(),
    )
    const entry: RegistryEntry = {
      eventType,
      wrappedCallback,
      options,
      unsubscribe: () => {
        // A once listener already removed itself; a later call does nothing.
        if (!entries.includes(entry)) return
        wrappedCallback.cancel()
        entries = entries.filter((e) => e !== entry)
        if (!hasCallbacks(eventType)) hooks.onEventTypeRemoved(eventType)
      },
    }
    unsubscribeFn = entry.unsubscribe
    return entry
  }

  return {
    add(eventType: string, callback: TrackCallback, options: ListenerOptions): () => void {
      const entry = createEntry(eventType, callback, options)
      const isFirst = !hasCallbacks(eventType)
      entries = [...entries, entry]
      if (isFirst) hooks.onEventTypeAdded(eventType)
      return entry.unsubscribe
    },

    invoke(event: TrackEvent): void {
      // Iterates the array as it was when the event arrived: a callback that
      // removes an entry (once) replaces `entries` and does not stop the loop.
      // A listener added during the dispatch is not in it.
      for (const entry of entries) {
        if (entry.eventType !== event.nativeEvent.type) continue
        // Removed by an earlier callback (unsubscribe or destroy()).
        if (!entries.includes(entry)) continue

        if (entry.options.selector != null) {
          if (!safeMatches(event.targetElement, entry.options.selector)) {
            continue
          }
        }

        // Each callback is on its own: an error from one does not stop the
        // others. Only callbacks are caught here; an adapter error is not.
        try {
          entry.wrappedCallback(event)
        } catch (error) {
          reportCallbackError(error)
        }
      }
    },

    clear(): void {
      const eventTypes = new Set(entries.map((e) => e.eventType))
      for (const entry of entries) {
        entry.wrappedCallback.cancel()
      }
      entries = []
      for (const eventType of eventTypes) hooks.onEventTypeRemoved(eventType)
    },
  }
}
