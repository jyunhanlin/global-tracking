// Integration tests with real react-dom (no fake fibers).
// They guard behavior that depends on React internals, e.g. the
// __reactFiber$ key naming and which DOM nodes React attaches fibers to.
import { createElement, act, forwardRef, memo } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { describe, it, expect, vi, beforeAll, afterEach } from 'vitest'
import { init } from './index'
import { resetFiberKeyCache } from './fiber'
import type { Tracker } from './index'

const hasOwnFiber = (el: Element): boolean =>
  Object.keys(el).some((k) => k.startsWith('__reactFiber$'))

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

// forwardRef stores the render function in fiber.type.render, not in fiber.type.
const FwdButton = forwardRef<HTMLButtonElement>(function FwdButton(_props, ref) {
  return createElement('button', { ref, 'data-testid': 'fwd', onClick: () => {} }, 'Go')
})

function FwdApp() {
  return createElement('div', null, createElement(FwdButton))
}

// A custom compare makes React keep the memo wrapper as its own fiber.
const MemoFwdButton = memo(
  forwardRef<HTMLButtonElement>(function MemoFwdButton(_props, ref) {
    return createElement('button', { ref, 'data-testid': 'memo-fwd', onClick: () => {} }, 'Go')
  }),
  () => true,
)

function MemoFwdApp() {
  return createElement('div', null, createElement(MemoFwdButton))
}

// displayName set on the forwardRef object, the usual place in user code.
const NamedFwd = forwardRef<HTMLButtonElement>(function Inner(_props, ref) {
  return createElement('button', { ref, 'data-testid': 'named-fwd', onClick: () => {} }, 'Go')
})
NamedFwd.displayName = 'NamedFwd'

function NamedFwdApp() {
  return createElement('div', null, createElement(NamedFwd))
}

// An arrow function has an empty name, so the walk must continue to AnonFwdApp.
const AnonFwd = forwardRef<HTMLButtonElement>((_props, ref) =>
  createElement('button', { ref, 'data-testid': 'anon-fwd', onClick: () => {} }, 'Go'),
)

function AnonFwdApp() {
  return createElement('div', null, createElement(AnonFwd))
}

describe('tracker with real react-dom', () => {
  let container: HTMLElement
  let root: Root
  let tracker: Tracker

  beforeAll(() => {
    // Tell React this is a test environment so act() works without warnings.
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  })

  function render(component: () => ReturnType<typeof createElement>): void {
    resetFiberKeyCache()
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    act(() => root.render(createElement(component)))
    tracker = init()
  }

  afterEach(() => {
    tracker.destroy()
    act(() => root.unmount())
    container.remove()
  })

  it('reports the onClick owner when clicking dangerouslySetInnerHTML content', () => {
    render(Card)
    const card = container.querySelector('[data-testid="card"]')!
    const inner = container.querySelector('#inner')!

    // Premise: React attaches a fiber to the host div, not to the injected markup.
    expect(hasOwnFiber(card)).toBe(true)
    expect(hasOwnFiber(inner)).toBe(false)

    const onClick = vi.fn()
    tracker.on('click', onClick)
    inner.dispatchEvent(new MouseEvent('click', { bubbles: true }))

    expect(onClick).toHaveBeenCalledOnce()
    const event = onClick.mock.calls[0][0]
    expect(event.nativeEvent.target).toBe(inner)
    expect(event.targetElement).toBe(card)
    expect(event.componentName).toBe('Card')
    expect(event.targetProps?.['data-testid']).toBe('card')
  })

  it('reports null targetProps for a non-React <a> inside a React host element', () => {
    render(RichText)
    const host = container.querySelector('[data-testid="host"]')!
    const link = container.querySelector('#injected')!

    // Premise: the host div has a fiber, the injected <a> does not.
    expect(hasOwnFiber(host)).toBe(true)
    expect(hasOwnFiber(link)).toBe(false)

    const onClick = vi.fn()
    tracker.on('click', onClick)
    link.dispatchEvent(new MouseEvent('click', { bubbles: true }))

    expect(onClick).toHaveBeenCalledOnce()
    const event = onClick.mock.calls[0][0]
    expect(event.targetElement).toBe(link)
    expect(event.componentName).toBe('RichText')
    // Own props only: before 0.4 this returned the host div's props.
    expect(event.targetProps).toBeNull()
  })

  it('tracks a regular React onClick element with its own props', () => {
    render(PlainButton)
    const button = container.querySelector('[data-testid="plain"]')!

    const onClick = vi.fn()
    tracker.on('click', onClick)
    button.dispatchEvent(new MouseEvent('click', { bubbles: true }))

    expect(onClick).toHaveBeenCalledOnce()
    const event = onClick.mock.calls[0][0]
    expect(event.targetElement).toBe(button)
    expect(event.componentName).toBe('PlainButton')
    expect(event.targetProps).toMatchObject({ 'data-testid': 'plain', children: 'Go' })
  })

  it('reports the forwardRef component as the component name', () => {
    render(FwdApp)
    const button = container.querySelector('[data-testid="fwd"]')!

    const onClick = vi.fn()
    tracker.on('click', onClick)
    button.dispatchEvent(new MouseEvent('click', { bubbles: true }))

    expect(onClick).toHaveBeenCalledOnce()
    expect(onClick.mock.calls[0][0].componentName).toBe('FwdButton')
  })

  it('reports the inner name of memo(forwardRef) with a custom compare', () => {
    render(MemoFwdApp)
    const button = container.querySelector('[data-testid="memo-fwd"]')!

    const onClick = vi.fn()
    tracker.on('click', onClick)
    button.dispatchEvent(new MouseEvent('click', { bubbles: true }))

    expect(onClick).toHaveBeenCalledOnce()
    expect(onClick.mock.calls[0][0].componentName).toBe('MemoFwdButton')
  })

  it('prefers the displayName set on the forwardRef object', () => {
    render(NamedFwdApp)
    const button = container.querySelector('[data-testid="named-fwd"]')!

    const onClick = vi.fn()
    tracker.on('click', onClick)
    button.dispatchEvent(new MouseEvent('click', { bubbles: true }))

    expect(onClick).toHaveBeenCalledOnce()
    expect(onClick.mock.calls[0][0].componentName).toBe('NamedFwd')
  })

  it('skips an anonymous forwardRef and reports the nearest named component', () => {
    render(AnonFwdApp)
    const button = container.querySelector('[data-testid="anon-fwd"]')!

    const onClick = vi.fn()
    tracker.on('click', onClick)
    button.dispatchEvent(new MouseEvent('click', { bubbles: true }))

    expect(onClick).toHaveBeenCalledOnce()
    expect(onClick.mock.calls[0][0].componentName).toBe('AnonFwdApp')
  })
})
