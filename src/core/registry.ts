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
  getEventTypes(): Set<string>
  clear(): void
}

export function createRegistry(globalScheduling?: SchedulingOptions): Registry {
  let entries: RegistryEntry[] = []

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
        wrappedCallback.cancel?.()
        entries = entries.filter((e) => e !== entry)
      },
    }
    unsubscribeFn = entry.unsubscribe
    return entry
  }

  return {
    add(eventType: string, callback: TrackCallback, options: ListenerOptions): () => void {
      const entry = createEntry(eventType, callback, options)
      entries = [...entries, entry]
      return entry.unsubscribe
    },

    invoke(event: TrackEvent): void {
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

    getEventTypes(): Set<string> {
      return new Set(entries.map((e) => e.eventType))
    },

    clear(): void {
      for (const entry of entries) {
        entry.wrappedCallback.cancel?.()
      }
      entries = []
    },
  }
}

function wrapCallback(
  callback: TrackCallback,
  options: ListenerOptions,
  globalScheduling?: SchedulingOptions,
  onceUnsubscribe?: () => void,
): TrackCallback & { cancel?: () => void } {
  // once wraps innermost — fires when the actual callback executes, not when scheduled
  let cb = callback
  if (options.once === true && onceUnsubscribe != null) {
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
      : (globalScheduling ?? {})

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
