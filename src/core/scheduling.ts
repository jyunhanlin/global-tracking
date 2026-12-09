import type { ListenerOptions, SchedulingOptions, TrackCallback, TrackEvent } from './types'

/** A track callback whose pending calls can be cancelled. */
export type CancellableCallback = TrackCallback & { cancel(): void }

/**
 * Decides when a listener's callback runs.
 *
 * - A listener that sets any of debounce, throttle or idle ignores the global
 *   ones as a group.
 * - An option is on only when its value is a finite number greater than 0.
 *   So 0, a negative number, NaN and Infinity turn it off.
 * - Priority: debounce > throttle > idle.
 * - once wraps innermost: it counts a call when the callback runs, not when it
 *   is scheduled, and then calls onOnceRan.
 */
export function scheduleCallback(
  callback: TrackCallback,
  options: ListenerOptions,
  globalScheduling: SchedulingOptions,
  onOnceRan: () => void,
): CancellableCallback {
  const cb = options.once === true ? once(callback, onOnceRan) : callback

  const scheduling =
    options.debounce != null || options.throttle != null || options.idle != null
      ? options
      : globalScheduling

  if (isEnabled(scheduling.debounce)) return debounce(cb, scheduling.debounce)
  if (isEnabled(scheduling.throttle)) return throttle(cb, scheduling.throttle)
  if (isEnabled(scheduling.idle)) return idle(cb, scheduling.idle)
  return Object.assign((event: TrackEvent) => cb(event), { cancel: () => {} })
}

function isEnabled(ms: number | undefined): ms is number {
  return typeof ms === 'number' && Number.isFinite(ms) && ms > 0
}

function once(callback: TrackCallback, onRan: () => void): TrackCallback {
  let called = false
  return (event) => {
    if (called) return
    called = true
    // finally: a callback that throws counts as called and is removed too.
    try {
      callback(event)
    } finally {
      onRan()
    }
  }
}

/** Calls once, ms after the last event, with that event. */
function debounce(fn: TrackCallback, ms: number): CancellableCallback {
  let timeoutId: ReturnType<typeof setTimeout> | null = null

  function cancel(): void {
    if (timeoutId !== null) {
      clearTimeout(timeoutId)
      timeoutId = null
    }
  }

  return Object.assign(
    (event: TrackEvent): void => {
      cancel()
      timeoutId = setTimeout(() => {
        timeoutId = null
        fn(event)
      }, ms)
    },
    { cancel },
  )
}

/** Calls at once for the first event, then once at the end of the interval with its last event. */
function throttle(fn: TrackCallback, ms: number): CancellableCallback {
  let lastCallTime = 0
  let timeoutId: ReturnType<typeof setTimeout> | null = null
  let lastEvent: TrackEvent | null = null

  function cancel(): void {
    if (timeoutId !== null) {
      clearTimeout(timeoutId)
      timeoutId = null
    }
    lastEvent = null
  }

  return Object.assign(
    (event: TrackEvent): void => {
      const now = Date.now()
      const elapsed = now - lastCallTime

      if (elapsed >= ms) {
        lastCallTime = now
        fn(event)
        return
      }
      lastEvent = event
      if (timeoutId === null) {
        timeoutId = setTimeout(() => {
          timeoutId = null
          lastCallTime = Date.now()
          if (lastEvent !== null) {
            fn(lastEvent)
            lastEvent = null
          }
        }, ms - elapsed)
      }
    },
    { cancel },
  )
}

/**
 * Schedules each event on its own: with requestIdleCallback and the value as
 * its timeout, or with setTimeout when the browser has no requestIdleCallback.
 */
function idle(fn: TrackCallback, timeout: number): CancellableCallback {
  let pendingIds: number[] = []

  return Object.assign(
    (event: TrackEvent): void => {
      const id = scheduleIdle(() => {
        pendingIds = pendingIds.filter((pid) => pid !== id)
        fn(event)
      }, timeout)
      pendingIds = [...pendingIds, id]
    },
    {
      cancel: (): void => {
        for (const id of pendingIds) cancelIdle(id)
        pendingIds = []
      },
    },
  )
}

function scheduleIdle(cb: () => void, timeout: number): number {
  if (typeof requestIdleCallback === 'function') {
    return requestIdleCallback(cb, { timeout })
  }
  return setTimeout(cb, timeout) as unknown as number
}

function cancelIdle(id: number): void {
  if (typeof cancelIdleCallback === 'function') {
    cancelIdleCallback(id)
  } else {
    clearTimeout(id)
  }
}
