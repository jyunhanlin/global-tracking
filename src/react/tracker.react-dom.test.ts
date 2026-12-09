// Integration tests with real react-dom. They go through the public entry only:
// init(), on(), a real DOM event, then the track event. The fibers come from
// react-dom, except in the last describe block (see the comment there).
import {
  Component,
  act,
  createElement,
  forwardRef,
  memo,
  type ComponentType,
  type ReactElement,
} from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { describe, it, expect, vi, beforeAll, afterEach } from 'vitest'
import { init } from './index'
import type { Tracker, TrackEvent } from './index'

let roots: Root[] = []
let tracker: Tracker | null = null

beforeAll(() => {
  // Tell React this is a test environment so act() works without warnings.
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
})

afterEach(() => {
  tracker?.destroy()
  tracker = null
  for (const root of roots) act(() => root.unmount())
  roots = []
  document.body.replaceChildren()
  vi.restoreAllMocks()
})

/** Renders into a new root container in the document. */
function render(node: ComponentType | ReactElement): void {
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  roots.push(root)
  act(() => root.render(typeof node === 'function' ? createElement(node) : node))
}

function track(eventType = 'click'): TrackEvent[] {
  tracker ??= init()
  const events: TrackEvent[] = []
  tracker.on(eventType, (event) => events.push(event))
  return events
}

function $(selector: string): Element {
  const el = document.querySelector(selector)
  if (el === null) throw new Error(`no element for ${selector}`)
  return el
}

function click(el: Element): void {
  el.dispatchEvent(new MouseEvent('click', { bubbles: true }))
}

const hasOwnFiber = (el: Element): boolean =>
  Object.keys(el).some((k) => k.startsWith('__reactFiber$'))

describe('target element and target props', () => {
  function Card() {
    return createElement('div', {
      'data-testid': 'card',
      onClick: () => {},
      dangerouslySetInnerHTML: { __html: '<p><span id="inner">Read more</span></p>' },
    })
  }

  // No onClick: the injected <a> is interactive by tag, but has no fiber of its own.
  function RichText() {
    return createElement('div', {
      'data-testid': 'host',
      dangerouslySetInnerHTML: { __html: '<a id="injected" href="#x">link</a>' },
    })
  }

  function PlainButton() {
    return createElement('button', { 'data-testid': 'plain', onClick: () => {} }, 'Go')
  }

  it('reports the onClick owner when clicking dangerouslySetInnerHTML content', () => {
    render(Card)
    const card = $('[data-testid="card"]')
    const inner = $('#inner')

    // Premise: React attaches a fiber to the host div, not to the injected markup.
    expect(hasOwnFiber(card)).toBe(true)
    expect(hasOwnFiber(inner)).toBe(false)

    const events = track()
    click(inner)

    expect(events).toHaveLength(1)
    expect(events[0].nativeEvent.target).toBe(inner)
    expect(events[0].targetElement).toBe(card)
    expect(events[0].componentName).toBe('Card')
    expect(events[0].targetProps?.['data-testid']).toBe('card')
  })

  it('reports null targetProps for a non-React <a> inside a React host element', () => {
    render(RichText)
    const host = $('[data-testid="host"]')
    const link = $('#injected')

    // Premise: the host div has a fiber, the injected <a> does not.
    expect(hasOwnFiber(host)).toBe(true)
    expect(hasOwnFiber(link)).toBe(false)

    const events = track()
    click(link)

    expect(events).toHaveLength(1)
    expect(events[0].targetElement).toBe(link)
    expect(events[0].componentName).toBe('RichText')
    // Own props only: before 0.4 this returned the host div's props.
    expect(events[0].targetProps).toBeNull()
  })

  it('tracks a regular React onClick element with its own props', () => {
    render(PlainButton)
    const button = $('[data-testid="plain"]')

    const events = track()
    click(button)

    expect(events).toHaveLength(1)
    expect(events[0].targetElement).toBe(button)
    expect(events[0].componentName).toBe('PlainButton')
    expect(events[0].targetProps).toMatchObject({ 'data-testid': 'plain', children: 'Go' })
  })

  it('tracks a button outside any React root by its tag, with no component data', () => {
    render(PlainButton)
    const outside = document.body.appendChild(document.createElement('button'))

    const events = track()
    click(outside)

    expect(events).toHaveLength(1)
    expect(events[0].targetElement).toBe(outside)
    expect(events[0].componentName).toBeNull()
    expect(events[0].targetProps).toBeNull()
  })
})

describe('handler props', () => {
  const noop = (): void => {}

  // A <div> is not interactive by tag or role, so only the handler prop can make it the target.
  it.each(['onMouseDown', 'onMouseUp', 'onPointerDown', 'onPointerUp'])(
    'makes an element with only %s the target element of a click',
    (handler) => {
      render(createElement('div', { id: 'custom', [handler]: noop }))
      const custom = $('#custom')

      const events = track()
      click(custom)

      expect(events).toHaveLength(1)
      expect(events[0].targetElement).toBe(custom)
    },
  )

  it.each([
    ['onTouchStart', 'touchstart'],
    ['onTouchEnd', 'touchend'],
  ])('makes an element with only %s the target element of a %s event', (handler, eventType) => {
    render(createElement('div', { id: 'touch', [handler]: noop }))
    const touch = $('#touch')

    const events = track(eventType)
    touch.dispatchEvent(new TouchEvent(eventType, { bubbles: true }))

    expect(events).toHaveLength(1)
    expect(events[0].targetElement).toBe(touch)
  })

  // onMouseDown, not onClick: React throws in its own click listener for a bad onClick,
  // but reads onMouseDown only for mousedown events.
  it('does not count a handler prop that is not a function', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    render(createElement('div', { id: 'broken', onMouseDown: 'not a function' }))
    // Premise: React itself rejects the prop.
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining('listener to be a function'),
      'onMouseDown',
      'string',
    )

    const events = track()
    click($('#broken'))

    expect(events).toHaveLength(0)
  })
})

describe('component name', () => {
  function clickAndGetName(selector: string): string | null {
    const events = track()
    click($(selector))
    expect(events).toHaveLength(1)
    return events[0].componentName
  }

  it('reports the name of a class component', () => {
    class ClassButton extends Component {
      render() {
        return createElement('button', { id: 'class' }, 'Go')
      }
    }
    render(ClassButton)

    expect(clickAndGetName('#class')).toBe('ClassButton')
  })

  it('reports the displayName of a function component', () => {
    function Inner() {
      return createElement('button', { id: 'display' }, 'Go')
    }
    Inner.displayName = 'Shown'
    render(Inner)

    expect(clickAndGetName('#display')).toBe('Shown')
  })

  it('reports the component above host elements that wrap the target element', () => {
    function Panel() {
      return createElement(
        'section',
        null,
        createElement('div', null, createElement('button', { id: 'nested' }, 'Go')),
      )
    }
    render(Panel)

    expect(clickAndGetName('#nested')).toBe('Panel')
  })

  it('reports null for a host element rendered at the root', () => {
    render(createElement('button', { id: 'bare' }, 'Go'))

    expect(clickAndGetName('#bare')).toBeNull()
  })

  // The <a> is the depth-th descendant of the host div, so the host is depth parents up.
  it.each([
    ['Deep', 10],
    [null, 11],
  ])('reports %s for an injected <a> %i parents below its host element', (name, depth) => {
    const html =
      '<span>'.repeat(depth - 1) + '<a id="deep" href="#x">x</a>' + '</span>'.repeat(depth - 1)
    function Deep() {
      return createElement('div', { dangerouslySetInnerHTML: { __html: html } })
    }
    render(Deep)

    expect(clickAndGetName('#deep')).toBe(name)
  })

  // forwardRef stores the render function in fiber.type.render, not in fiber.type.
  it('reports the forwardRef component as the component name', () => {
    const FwdButton = forwardRef<HTMLButtonElement>(function FwdButton(_props, ref) {
      return createElement('button', { ref, id: 'fwd' }, 'Go')
    })
    render(() => createElement('div', null, createElement(FwdButton)))

    expect(clickAndGetName('#fwd')).toBe('FwdButton')
  })

  // A custom compare makes React keep the memo wrapper as its own fiber.
  it('reports the inner name of memo(forwardRef) with a custom compare', () => {
    const MemoFwdButton = memo(
      forwardRef<HTMLButtonElement>(function MemoFwdButton(_props, ref) {
        return createElement('button', { ref, id: 'memo-fwd' }, 'Go')
      }),
      () => true,
    )
    render(() => createElement('div', null, createElement(MemoFwdButton)))

    expect(clickAndGetName('#memo-fwd')).toBe('MemoFwdButton')
  })

  // displayName set on the forwardRef object, the usual place in user code.
  it('prefers the displayName set on the forwardRef object', () => {
    const NamedFwd = forwardRef<HTMLButtonElement>(function Inner(_props, ref) {
      return createElement('button', { ref, id: 'named-fwd' }, 'Go')
    })
    NamedFwd.displayName = 'NamedFwd'
    render(() => createElement('div', null, createElement(NamedFwd)))

    expect(clickAndGetName('#named-fwd')).toBe('NamedFwd')
  })

  // An arrow function has an empty name, so the walk must continue to AnonFwdApp.
  it('skips an anonymous forwardRef and reports the nearest named component', () => {
    const AnonFwd = forwardRef<HTMLButtonElement>((_props, ref) =>
      createElement('button', { ref, id: 'anon-fwd' }, 'Go'),
    )
    function AnonFwdApp() {
      return createElement('div', null, createElement(AnonFwd))
    }
    render(AnonFwdApp)

    expect(clickAndGetName('#anon-fwd')).toBe('AnonFwdApp')
  })
})

// The installed React (19) cannot produce these fiber property names, so these
// tests put a hand-made fiber on an element (CODING_STANDARDS.md allows this).
// They check the property lookup only. They do not prove that React 16 or 17,
// or a second copy of React, gives a fiber of this shape.
describe('fiber property names that the installed React cannot produce', () => {
  function handMadeElement(key: string, componentName: string): Element {
    const el = document.body.appendChild(document.createElement('div'))
    function component(): null {
      return null
    }
    Object.defineProperty(component, 'name', { value: componentName })
    ;(el as unknown as Record<string, unknown>)[key] = {
      type: 'div',
      memoizedProps: { onClick: () => {}, id: componentName },
      return: { type: component, memoizedProps: {}, return: null },
    }
    return el
  }

  it('finds a fiber under the __reactInternalInstance$ property (React 16 and 17)', () => {
    const el = handMadeElement('__reactInternalInstance$legacy', 'LegacyButton')

    const events = track()
    click(el)

    expect(events).toHaveLength(1)
    expect(events[0].targetElement).toBe(el)
    expect(events[0].componentName).toBe('LegacyButton')
    expect(events[0].targetProps?.id).toBe('LegacyButton')
  })

  it('finds a fiber under a second __reactFiber$ key after a lookup on a real React element', () => {
    render(() => createElement('button', { id: 'real', onClick: () => {} }, 'Go'))
    const events = track()
    click($('#real'))
    expect(events).toHaveLength(1)

    const other = handMadeElement('__reactFiber$othercopy', 'OtherCopyButton')
    click(other)

    expect(events).toHaveLength(2)
    expect(events[1].targetElement).toBe(other)
    expect(events[1].componentName).toBe('OtherCopyButton')
  })
})
