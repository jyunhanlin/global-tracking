import { describe, it, expect, vi, beforeEach, afterEach, type MockInstance } from 'vitest'
import { createTracker } from './tracker'
import type { Adapter } from './adapter'
import type { Tracker, TrackerConfig, TrackEvent } from './types'

describe('createTracker', () => {
  it('creates a tracker with default config', () => {
    const tracker = createTracker()
    expect(tracker).toBeDefined()
    expect(tracker.on).toBeTypeOf('function')
    expect(tracker.getLastEvent).toBeTypeOf('function')
    expect(tracker.destroy).toBeTypeOf('function')
    tracker.destroy()
  })

  it('on() returns unsubscribe function', () => {
    const tracker = createTracker()
    const unsub = tracker.on('click', vi.fn())
    expect(unsub).toBeTypeOf('function')
    unsub()
    tracker.destroy()
  })

  it('getLastEvent returns null initially', () => {
    const tracker = createTracker()
    expect(tracker.getLastEvent()).toBeNull()
    tracker.destroy()
  })

  it('attaches capture listener on document for registered event types', () => {
    const addSpy = vi.spyOn(document, 'addEventListener')
    const tracker = createTracker()

    tracker.on('click', vi.fn())
    expect(addSpy).toHaveBeenCalledWith('click', expect.any(Function), true)

    tracker.destroy()
    addSpy.mockRestore()
  })

  it('removes capture listener on destroy', () => {
    const removeSpy = vi.spyOn(document, 'removeEventListener')
    const tracker = createTracker()

    tracker.on('click', vi.fn())
    tracker.destroy()

    expect(removeSpy).toHaveBeenCalledWith('click', expect.any(Function), true)
    removeSpy.mockRestore()
  })

  it('tracks click on interactive element without an adapter', () => {
    const tracker = createTracker()
    const cb = vi.fn()

    tracker.on('click', cb)

    const button = document.createElement('button')
    button.textContent = 'Click'
    document.body.appendChild(button)

    button.click()

    expect(cb).toHaveBeenCalledOnce()
    const event = tracker.getLastEvent()
    expect(event?.nativeEvent.type).toBe('click')
    expect(event?.componentName).toBeNull()
    expect(event?.targetProps).toBeNull()

    button.remove()
    tracker.destroy()
  })

  it('fills componentName and targetProps from the adapter', () => {
    const adapter: Adapter = {
      hasEventHandler: () => true,
      getComponentName: () => 'Card',
      getProps: () => ({ id: 'card' }),
    }
    const tracker = createTracker(undefined, adapter)
    const cb = vi.fn()
    tracker.on('click', cb)

    const div = document.createElement('div')
    document.body.appendChild(div)
    div.click()

    expect(cb).toHaveBeenCalledOnce()
    expect(cb.mock.calls[0][0]).toMatchObject({
      targetElement: div,
      componentName: 'Card',
      targetProps: { id: 'card' },
    })

    div.remove()
    tracker.destroy()
  })

  it('respects enabled: false config — no DOM listeners attached', () => {
    const addSpy = vi.spyOn(document, 'addEventListener')
    const tracker = createTracker({ enabled: false })
    const cb = vi.fn()

    tracker.on('click', cb)

    // No DOM listener should be attached at all
    expect(addSpy).not.toHaveBeenCalled()

    const button = document.createElement('button')
    document.body.appendChild(button)
    button.click()

    expect(cb).not.toHaveBeenCalled()
    expect(tracker.getLastEvent()).toBeNull()

    button.remove()
    tracker.destroy()
    addSpy.mockRestore()
  })

  it('destroy prevents further tracking', () => {
    const tracker = createTracker()
    const cb = vi.fn()

    tracker.on('click', cb)
    tracker.destroy()

    const button = document.createElement('button')
    document.body.appendChild(button)
    button.click()

    expect(cb).not.toHaveBeenCalled()
    button.remove()
  })

  it('supports multiple listeners for same event type', () => {
    const tracker = createTracker()
    const cb1 = vi.fn()
    const cb2 = vi.fn()
    const cb3 = vi.fn()

    tracker.on('click', cb1)
    tracker.on('click', cb2)
    tracker.on('click', cb3)

    const button = document.createElement('button')
    document.body.appendChild(button)

    button.click()

    expect(cb1).toHaveBeenCalledOnce()
    expect(cb2).toHaveBeenCalledOnce()
    expect(cb3).toHaveBeenCalledOnce()

    button.remove()
    tracker.destroy()
  })

  it('unsubscribing one listener does not affect others', () => {
    const addSpy = vi.spyOn(document, 'addEventListener')
    const removeSpy = vi.spyOn(document, 'removeEventListener')
    const tracker = createTracker()
    const cb1 = vi.fn()
    const cb2 = vi.fn()

    const unsub1 = tracker.on('click', cb1)
    tracker.on('click', cb2)

    // only one DOM listener should be added
    const addCalls = addSpy.mock.calls.filter(([type]) => type === 'click')
    expect(addCalls).toHaveLength(1)

    // unsubscribe cb1, cb2 is still registered → DOM listener stays
    unsub1()
    const removeCalls = removeSpy.mock.calls.filter(([type]) => type === 'click')
    expect(removeCalls).toHaveLength(0)

    const button = document.createElement('button')
    document.body.appendChild(button)
    button.click()

    expect(cb1).not.toHaveBeenCalled()
    expect(cb2).toHaveBeenCalledOnce()

    button.remove()
    tracker.destroy()
    addSpy.mockRestore()
    removeSpy.mockRestore()
  })

  it('removes DOM listener only when last callback for that type unsubscribes', () => {
    const removeSpy = vi.spyOn(document, 'removeEventListener')
    const tracker = createTracker()

    const unsub1 = tracker.on('click', vi.fn())
    const unsub2 = tracker.on('click', vi.fn())

    unsub1()
    // still one click listener in registry → DOM listener stays
    expect(removeSpy.mock.calls.filter(([type]) => type === 'click')).toHaveLength(0)

    unsub2()
    // no more click listeners → DOM listener removed
    expect(removeSpy.mock.calls.filter(([type]) => type === 'click')).toHaveLength(1)

    removeSpy.mockRestore()
    tracker.destroy()
  })

  it('unsubscribing one event type keeps tracking other types (shared handler)', () => {
    const tracker = createTracker()
    const onClick = vi.fn()
    const onFocus = vi.fn()

    const unsubClick = tracker.on('click', onClick)
    tracker.on('focus', onFocus)
    unsubClick()

    const button = document.createElement('button')
    document.body.appendChild(button)
    button.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    button.dispatchEvent(new FocusEvent('focus'))

    expect(onClick).not.toHaveBeenCalled()
    expect(onFocus).toHaveBeenCalledOnce()

    button.remove()
    tracker.destroy()
  })

  it('applies global debounce config', () => {
    vi.useFakeTimers()
    const tracker = createTracker({ debounce: 200 })
    const cb = vi.fn()

    tracker.on('click', cb)

    const button = document.createElement('button')
    document.body.appendChild(button)

    button.click()
    expect(cb).not.toHaveBeenCalled()

    vi.advanceTimersByTime(200)
    expect(cb).toHaveBeenCalledOnce()

    button.remove()
    tracker.destroy()
    vi.useRealTimers()
  })

  it('listener scheduling overrides global scheduling', () => {
    vi.useFakeTimers()
    const tracker = createTracker({ debounce: 200 })
    const cb = vi.fn()

    tracker.on('click', cb, { throttle: 100 })

    const button = document.createElement('button')
    document.body.appendChild(button)

    button.click()
    // throttle executes immediately on first call
    expect(cb).toHaveBeenCalledOnce()

    button.remove()
    tracker.destroy()
    vi.useRealTimers()
  })

  it('logs events when debug is true', () => {
    const consoleSpy = vi.spyOn(console, 'debug').mockImplementation(() => {})
    const tracker = createTracker({ debug: true })

    tracker.on('click', vi.fn())

    const button = document.createElement('button')
    document.body.appendChild(button)

    button.click()

    expect(consoleSpy).toHaveBeenCalledWith('[global-tracking]', expect.anything())

    button.remove()
    tracker.destroy()
    consoleSpy.mockRestore()
  })
})

// The cases below share one page and one tracker, and read the capture
// listeners on document through spies.
describe('listener lifecycle and scheduling', () => {
  let tracker: Tracker
  let button: HTMLButtonElement
  let addSpy: MockInstance<typeof document.addEventListener>
  let removeSpy: MockInstance<typeof document.removeEventListener>

  function start(config?: TrackerConfig, adapter?: Adapter): Tracker {
    tracker = createTracker(config, adapter)
    return tracker
  }

  function domCalls(spy: MockInstance): number {
    return spy.mock.calls.filter(([type]) => type === 'click').length
  }

  beforeEach(() => {
    vi.useFakeTimers()
    addSpy = vi.spyOn(document, 'addEventListener')
    removeSpy = vi.spyOn(document, 'removeEventListener')
    button = document.createElement('button')
    document.body.appendChild(button)
  })

  afterEach(() => {
    tracker.destroy()
    document.body.innerHTML = ''
    addSpy.mockRestore()
    removeSpy.mockRestore()
    vi.useRealTimers()
  })

  describe('once', () => {
    it('calls the callback for the first event only', () => {
      const cb = vi.fn()
      start().on('click', cb, { once: true })

      button.click()
      button.click()

      expect(cb).toHaveBeenCalledOnce()
    })

    // A once listener that fired and an unsubscribe by the user leave the same state.
    it.each([
      ['unsubscribe by the user', (unsub: () => void) => unsub()],
      ['once after it fires', () => {}],
    ])('after %s: no DOM listener, no adapter call, no new last event', (_, remove) => {
      const getComponentName = vi.fn(() => 'Card')
      start(undefined, { getComponentName })
      const unsub = tracker.on('click', vi.fn(), { once: true })

      button.click()
      remove(unsub)
      const lastEvent = tracker.getLastEvent()
      expect(lastEvent).not.toBeNull()
      expect(domCalls(removeSpy)).toBe(1)

      getComponentName.mockClear()
      button.click()

      expect(getComponentName).not.toHaveBeenCalled()
      expect(tracker.getLastEvent()).toBe(lastEvent)
    })

    it('keeps a normal listener for the same event type working', () => {
      const onceCb = vi.fn()
      const normalCb = vi.fn()
      start().on('click', onceCb, { once: true })
      tracker.on('click', normalCb)

      button.click()
      button.click()

      expect(onceCb).toHaveBeenCalledOnce()
      expect(normalCb).toHaveBeenCalledTimes(2)
      expect(domCalls(removeSpy)).toBe(0)
    })

    it('runs every callback of the event that removes the DOM listener', () => {
      const first = vi.fn()
      const second = vi.fn()
      start().on('click', first, { once: true })
      tracker.on('click', second, { once: true })

      button.click()

      expect(first).toHaveBeenCalledOnce()
      expect(second).toHaveBeenCalledOnce()
      expect(domCalls(removeSpy)).toBe(1)
    })

    it.each([
      ['debounce', { debounce: 200 }, 200],
      ['idle', { idle: 1000 }, 1000],
    ])('with %s: keeps the DOM listener until the callback runs', (_, scheduling, ms) => {
      const cb = vi.fn()
      start().on('click', cb, { once: true, ...scheduling })

      button.click()
      button.click()
      expect(cb).not.toHaveBeenCalled()
      expect(domCalls(removeSpy)).toBe(0)

      vi.advanceTimersByTime(ms)
      expect(cb).toHaveBeenCalledOnce()
      expect(domCalls(removeSpy)).toBe(1)

      button.click()
      vi.advanceTimersByTime(ms)
      expect(cb).toHaveBeenCalledOnce()
    })

    it('with throttle: removes the DOM listener when the first call runs', () => {
      const cb = vi.fn()
      start().on('click', cb, { once: true, throttle: 100 })

      button.click()
      expect(cb).toHaveBeenCalledOnce()
      expect(domCalls(removeSpy)).toBe(1)

      vi.advanceTimersByTime(100)
      button.click()
      expect(cb).toHaveBeenCalledOnce()
    })

    it('with selector: an event that does not match leaves the DOM listener', () => {
      const cb = vi.fn()
      button.className = 'buy'
      const other = document.createElement('button')
      document.body.appendChild(other)
      start().on('click', cb, { once: true, selector: '.buy' })

      other.click()
      expect(cb).not.toHaveBeenCalled()
      expect(domCalls(removeSpy)).toBe(0)

      button.click()
      expect(cb).toHaveBeenCalledOnce()
      expect(domCalls(removeSpy)).toBe(1)
    })

    it('ignores a call to its unsubscribe function after it fired', () => {
      const later = vi.fn()
      const unsub = start().on('click', vi.fn(), { once: true })
      button.click()
      tracker.on('click', later)

      unsub()
      button.click()

      expect(later).toHaveBeenCalledOnce()
      expect(domCalls(removeSpy)).toBe(1)
    })

    it('can be unsubscribed before it fires', () => {
      const cb = vi.fn()
      const unsub = start().on('click', cb, { once: true })

      unsub()
      button.click()

      expect(cb).not.toHaveBeenCalled()
      expect(domCalls(removeSpy)).toBe(1)
    })

    it('lets a new listener for the event type start tracking again', () => {
      const cb = vi.fn()
      start().on('click', vi.fn(), { once: true })
      button.click()

      tracker.on('click', cb)
      button.click()

      expect(domCalls(addSpy)).toBe(2)
      expect(cb).toHaveBeenCalledOnce()
    })

    it('lets destroy() run after it fired', () => {
      start().on('click', vi.fn(), { once: true })
      button.click()

      tracker.destroy()

      expect(domCalls(removeSpy)).toBe(1)
    })
  })

  describe('which events reach a callback', () => {
    it('calls a callback only for its own event type', () => {
      const cb = vi.fn()
      start().on('click', cb)

      button.dispatchEvent(new Event('input', { bubbles: true }))

      expect(cb).not.toHaveBeenCalled()
    })

    it('does not track an element that matches ignoreSelectors from the config', () => {
      const cb = vi.fn()
      button.className = 'no-track'
      start({ ignoreSelectors: ['.no-track'] }).on('click', cb)

      button.click()

      expect(cb).not.toHaveBeenCalled()
      expect(tracker.getLastEvent()).toBeNull()
    })

    it('selector: calls the callback only when the target element matches', () => {
      const cb = vi.fn()
      const nav = document.createElement('nav')
      const navLink = document.createElement('a')
      navLink.href = '#'
      nav.appendChild(navLink)
      document.body.appendChild(nav)
      start().on('click', cb, { selector: 'nav a' })

      navLink.click()
      button.click()

      expect(cb).toHaveBeenCalledOnce()
      expect(cb.mock.calls[0][0].targetElement).toBe(navLink)
    })

    it('selector: an invalid one does not call the callback and does not stop other listeners', () => {
      const cb = vi.fn()
      const other = vi.fn()
      const tracker = start()
      tracker.on('click', cb, { selector: '!!!' })
      // Registered after the invalid one: an error from the selector check
      // would end the dispatch before this listener runs.
      tracker.on('click', other)

      expect(() => button.click()).not.toThrow()
      expect(cb).not.toHaveBeenCalled()
      expect(other).toHaveBeenCalledOnce()
    })
  })

  describe('listener scheduling', () => {
    it('debounce calls the callback once after the last event', () => {
      const cb = vi.fn()
      start().on('click', cb, { debounce: 100 })

      button.click()
      button.click()
      button.click()
      expect(cb).not.toHaveBeenCalled()

      vi.advanceTimersByTime(100)
      expect(cb).toHaveBeenCalledOnce()
    })

    it('throttle calls the callback at most once per interval', () => {
      const cb = vi.fn()
      start().on('click', cb, { throttle: 100 })

      button.click()
      button.click()
      button.click()

      expect(cb).toHaveBeenCalledOnce()
    })

    it('idle defers the callback', () => {
      const cb = vi.fn()
      start().on('click', cb, { idle: 1000 })

      button.click()
      expect(cb).not.toHaveBeenCalled()

      vi.advanceTimersByTime(1000)
      expect(cb).toHaveBeenCalledOnce()
    })

    it('unsubscribe cancels a pending idle call', () => {
      const cb = vi.fn()
      const unsub = start().on('click', cb, { idle: 1000 })

      button.click()
      unsub()
      vi.advanceTimersByTime(2000)

      expect(cb).not.toHaveBeenCalled()
    })

    it('replaces the global scheduling as a group', () => {
      const cb = vi.fn()
      start({ debounce: 200 }).on('click', cb, { idle: 1000 })

      button.click()
      vi.advanceTimersByTime(200)
      expect(cb).not.toHaveBeenCalled()

      vi.advanceTimersByTime(800)
      expect(cb).toHaveBeenCalledOnce()
    })

    it('0 opts out of the global scheduling', () => {
      const cb = vi.fn()
      start({ debounce: 200 }).on('click', cb, { debounce: 0 })

      button.click()

      expect(cb).toHaveBeenCalledOnce()
    })

    it('global priority is debounce > throttle > idle', () => {
      const cb = vi.fn()
      start({ debounce: 200, throttle: 100, idle: 1000 }).on('click', cb)

      button.click()
      expect(cb).not.toHaveBeenCalled()

      vi.advanceTimersByTime(200)
      expect(cb).toHaveBeenCalledOnce()
    })

    describe('which track event a scheduled callback gets', () => {
      // Each dispatch gets its own native event, so a call shows which event it carries.
      function click(el: Element = button): MouseEvent {
        const event = new MouseEvent('click', { bubbles: true })
        el.dispatchEvent(event)
        return event
      }

      // toEqual would pass for any two clicks: jsdom events have no own fields to compare.
      function expectEvents(cb: ReturnType<typeof vi.fn>, expected: Event[]): void {
        const received = cb.mock.calls.map(([event]) => (event as TrackEvent).nativeEvent)
        expect(received).toHaveLength(expected.length)
        received.forEach((event, i) => expect(event).toBe(expected[i]))
      }

      it('debounce: the callback gets the track event of the last event', () => {
        const cb = vi.fn()
        start().on('click', cb, { debounce: 100 })

        click()
        click()
        const last = click()
        vi.advanceTimersByTime(100)

        expectEvents(cb, [last])
      })

      it('throttle: the first event at once, the last event of the interval at its end', () => {
        const cb = vi.fn()
        start().on('click', cb, { throttle: 100 })

        const first = click()
        expectEvents(cb, [first])

        vi.advanceTimersByTime(50)
        click()
        const lastInInterval = click()
        expectEvents(cb, [first])

        vi.advanceTimersByTime(50)
        expectEvents(cb, [first, lastInInterval])

        vi.advanceTimersByTime(100)
        const afterInterval = click()
        expectEvents(cb, [first, lastInInterval, afterInterval])
      })

      it('idle: each event gives its own call, in order', () => {
        const cb = vi.fn()
        start().on('click', cb, { idle: 1000 })

        const first = click()
        const second = click()
        vi.advanceTimersByTime(1000)

        expectEvents(cb, [first, second])
      })
    })

    // Debounce holds both events; throttle runs the first and holds the second.
    it.each([
      ['debounce', { debounce: 100 }, 0],
      ['throttle', { throttle: 100 }, 1],
    ])('unsubscribe cancels a pending %s call', (_, scheduling, callsBeforeUnsubscribe) => {
      const cb = vi.fn()
      const unsub = start().on('click', cb, scheduling)

      button.click()
      button.click()
      expect(cb).toHaveBeenCalledTimes(callsBeforeUnsubscribe)
      unsub()
      vi.advanceTimersByTime(1000)

      expect(cb).toHaveBeenCalledTimes(callsBeforeUnsubscribe)
    })

    it('destroy() cancels every pending call', () => {
      const debounced = vi.fn()
      const throttled = vi.fn()
      const idled = vi.fn()
      start().on('click', debounced, { debounce: 100 })
      tracker.on('click', throttled, { throttle: 100 })
      tracker.on('click', idled, { idle: 100 })

      button.click()
      button.click()
      tracker.destroy()
      vi.advanceTimersByTime(1000)

      expect(debounced).not.toHaveBeenCalled()
      // The first throttle call runs at once; the second one was pending.
      expect(throttled).toHaveBeenCalledOnce()
      expect(idled).not.toHaveBeenCalled()
    })

    it('listener priority is debounce > throttle > idle', () => {
      const all = vi.fn()
      const throttleAndIdle = vi.fn()
      start().on('click', all, { debounce: 200, throttle: 100, idle: 1000 })
      tracker.on('click', throttleAndIdle, { throttle: 100, idle: 1000 })

      button.click()
      expect(all).not.toHaveBeenCalled()
      expect(throttleAndIdle).toHaveBeenCalledOnce()

      vi.advanceTimersByTime(200)
      expect(all).toHaveBeenCalledOnce()
    })

    // jsdom has no requestIdleCallback. The stubs stand for the browser
    // functions, so the path a browser takes runs here too.
    describe('with requestIdleCallback', () => {
      let idleCallbacks: Map<number, IdleRequestCallback>
      let requestIdle: ReturnType<typeof vi.fn>
      let cancelIdle: ReturnType<typeof vi.fn>

      beforeEach(() => {
        idleCallbacks = new Map()
        let nextId = 1
        requestIdle = vi.fn((cb: IdleRequestCallback) => {
          const id = nextId++
          idleCallbacks.set(id, cb)
          return id
        })
        cancelIdle = vi.fn((id: number) => idleCallbacks.delete(id))
        vi.stubGlobal('requestIdleCallback', requestIdle)
        vi.stubGlobal('cancelIdleCallback', cancelIdle)
      })

      afterEach(() => {
        vi.unstubAllGlobals()
      })

      function runIdleCallbacks(): void {
        const pending = [...idleCallbacks.values()]
        idleCallbacks.clear()
        for (const cb of pending) cb({ didTimeout: false, timeRemaining: () => 50 })
      }

      it('idle passes its value as the timeout and runs when the idle callback fires', () => {
        const cb = vi.fn()
        start().on('click', cb, { idle: 1000 })

        button.click()
        expect(requestIdle).toHaveBeenCalledWith(expect.any(Function), { timeout: 1000 })
        expect(cb).not.toHaveBeenCalled()

        runIdleCallbacks()
        expect(cb).toHaveBeenCalledOnce()
      })

      it('unsubscribe cancels through cancelIdleCallback', () => {
        const cb = vi.fn()
        const unsub = start().on('click', cb, { idle: 1000 })

        button.click()
        const id = requestIdle.mock.results[0].value as number
        unsub()
        runIdleCallbacks()

        expect(cancelIdle).toHaveBeenCalledWith(id)
        expect(cb).not.toHaveBeenCalled()
      })
    })
  })
})
