import type { TrackEvent, TrackCallback, ListenerOptions, SchedulingOptions } from './types'
import { debounce } from './utils/debounce'
import { throttle } from './utils/throttle'
import { idle } from './utils/idle'
import { safeMatches } from './utils/safe-selector'

interface RegistryEntry {
  readonly eventType: string
  readonly wrappedCallback: TrackCallback & { cancel?: () => void }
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
    const wrappedCallback = wrapCallback(callback, options, globalScheduling, () =>
      unsubscribeFn?.(),
    )
    const entry: RegistryEntry = {
      eventType,
      wrappedCallback,
      options,
      unsubscribe: () => {
        // A once listener already removed itself; a later call does nothing.
        if (!entries.includes(entry)) return
        wrappedCallback.cancel?.()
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
      for (const entry of entries) {
        if (entry.eventType !== event.nativeEvent.type) continue

        if (entry.options.selector != null) {
          if (!safeMatches(event.targetElement, entry.options.selector)) {
            continue
          }
        }

        entry.wrappedCallback(event)
      }
    },

    clear(): void {
      const eventTypes = new Set(entries.map((e) => e.eventType))
      for (const entry of entries) {
        entry.wrappedCallback.cancel?.()
      }
      entries = []
      for (const eventType of eventTypes) hooks.onEventTypeRemoved(eventType)
    },
  }
}

function wrapCallback(
  callback: TrackCallback,
  options: ListenerOptions,
  globalScheduling: SchedulingOptions,
  onceUnsubscribe: () => void,
): TrackCallback & { cancel?: () => void } {
  // once wraps innermost — fires when the actual callback executes, not when scheduled
  let cb = callback
  if (options.once === true) {
    let called = false
    cb = (event: TrackEvent) => {
      if (called) return
      called = true
      callback(event)
      onceUnsubscribe()
    }
  }

  const scheduling =
    options.debounce != null || options.throttle != null || options.idle != null
      ? options
      : globalScheduling

  // Priority: debounce > throttle > idle
  if (scheduling.debounce != null && scheduling.debounce > 0) {
    return debounce(cb, scheduling.debounce)
  }
  if (scheduling.throttle != null && scheduling.throttle > 0) {
    return throttle(cb, scheduling.throttle)
  }
  if (scheduling.idle != null && scheduling.idle > 0) {
    return idle(cb, scheduling.idle)
  }
  return cb
}
