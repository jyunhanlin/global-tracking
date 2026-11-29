// The core entry runs without an adapter, even on a page rendered by React.
import { createElement, act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { describe, it, expect, vi, beforeAll, afterEach } from 'vitest'
import { init, type Tracker } from './index'

function Page() {
  return createElement(
    'div',
    null,
    createElement('button', { id: 'btn', 'data-track': 'save' }, 'Save'),
    createElement('div', { id: 'role', role: 'button' }, 'Role'),
    createElement('div', { id: 'handler', onClick: () => {} }, 'Handler only'),
  )
}

describe('core entry (no adapter) with real react-dom', () => {
  let container: HTMLElement
  let root: Root
  let tracker: Tracker

  beforeAll(() => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  })

  function setup(): ReturnType<typeof vi.fn> {
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    act(() => root.render(createElement(Page)))
    tracker = init()
    const onClick = vi.fn()
    tracker.on('click', onClick)
    return onClick
  }

  function click(selector: string): void {
    container.querySelector(selector)!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  }

  afterEach(() => {
    tracker.destroy()
    act(() => root.unmount())
    container.remove()
  })

  it.each(['#btn', '#role'])('tracks %s with null componentName and targetProps', (selector) => {
    const onClick = setup()
    click(selector)

    expect(onClick).toHaveBeenCalledOnce()
    const event = onClick.mock.calls[0][0]
    expect(event.targetElement).toBe(container.querySelector(selector))
    expect(event.componentName).toBeNull()
    expect(event.targetProps).toBeNull()
  })

  it('does not track a <div> whose only interactivity is a React onClick', () => {
    const onClick = setup()
    click('#handler')

    expect(onClick).not.toHaveBeenCalled()
    expect(tracker.getLastEvent()).toBeNull()
  })
})
