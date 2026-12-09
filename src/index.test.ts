// The core entry runs without an adapter, even on a page rendered by React.
import { createElement, act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { describe, it, expect, vi, beforeAll, afterEach } from 'vitest'
import { init, type Adapter, type Tracker } from './index'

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

describe('core entry with a custom adapter', () => {
  let tracker: Tracker | undefined

  afterEach(() => {
    tracker?.destroy()
    tracker = undefined
    document.body.innerHTML = ''
  })

  function render(html: string): void {
    document.body.innerHTML = html
  }

  function track(eventType: string, adapter: Adapter): ReturnType<typeof vi.fn> {
    tracker = init({}, adapter)
    const callback = vi.fn()
    tracker.on(eventType, callback)
    return callback
  }

  function dispatch(selector: string, event: Event): void {
    document.querySelector(selector)!.dispatchEvent(event)
  }

  it('tracks a <div data-track> with no tag or role when only hasEventHandler is given', () => {
    render('<div id="card" data-track="save"><span id="label">Save</span></div>')
    const onClick = track('click', { hasEventHandler: (el) => el.hasAttribute('data-track') })

    dispatch('#label', new MouseEvent('click', { bubbles: true }))

    expect(onClick).toHaveBeenCalledOnce()
    const event = onClick.mock.calls[0][0]
    expect(event.targetElement).toBe(document.querySelector('#card'))
    expect(event.componentName).toBeNull()
    expect(event.targetProps).toBeNull()
  })

  it('puts getComponentName and getProps results in the track event', () => {
    render('<div id="card" data-track="save">Save</div>')
    const onClick = track('click', {
      hasEventHandler: (el) => el.hasAttribute('data-track'),
      getComponentName: (el) => el.closest('[data-track]')?.getAttribute('data-track') ?? null,
      getProps: (el) => ({ track: el.getAttribute('data-track') }),
    })

    dispatch('#card', new MouseEvent('click', { bubbles: true }))

    expect(onClick).toHaveBeenCalledOnce()
    const event = onClick.mock.calls[0][0]
    expect(event.componentName).toBe('save')
    expect(event.targetProps).toEqual({ track: 'save' })
  })

  it('calls the methods of an adapter written as a class with this bound', () => {
    class AttributeAdapter implements Adapter {
      constructor(private readonly attribute: string) {}
      hasEventHandler(el: Element): boolean {
        return el.hasAttribute(this.attribute)
      }
      getComponentName(el: Element): string | null {
        return el.getAttribute(this.attribute)
      }
    }
    render('<div id="card" data-track="save">Save</div>')
    const onClick = track('click', new AttributeAdapter('data-track'))

    dispatch('#card', new MouseEvent('click', { bubbles: true }))

    expect(onClick).toHaveBeenCalledOnce()
    expect(onClick.mock.calls[0][0].componentName).toBe('save')
  })

  it('tracks a click on an element that an exact-event-type adapter marks for mousedown, not keydown', () => {
    render('<div id="down" data-on="mousedown">Down</div><div id="key" data-on="keydown">Key</div>')
    const onClick = track('click', {
      hasEventHandler: (el, eventType) => el.getAttribute('data-on') === eventType,
    })

    dispatch('#down', new MouseEvent('click', { bubbles: true }))
    dispatch('#key', new MouseEvent('click', { bubbles: true }))

    expect(onClick).toHaveBeenCalledOnce()
    expect(onClick.mock.calls[0][0].targetElement).toBe(document.querySelector('#down'))
  })

  it('still tracks a click with an adapter that adds the related event types itself, as for 0.6.0', () => {
    const clickAndRelatedTypes = ['click', 'mousedown', 'mouseup', 'pointerdown', 'pointerup']
    render('<div id="down" data-on="mousedown">Down</div>')
    const onClick = track('click', {
      hasEventHandler: (el, eventType) => {
        const events = eventType === 'click' ? clickAndRelatedTypes : [eventType]
        return events.includes(el.getAttribute('data-on') ?? '')
      },
    })

    dispatch('#down', new MouseEvent('click', { bubbles: true }))

    expect(onClick).toHaveBeenCalledOnce()
    expect(onClick.mock.calls[0][0].targetElement).toBe(document.querySelector('#down'))
  })

  it('still tracks a native <button> when hasEventHandler returns false', () => {
    render('<button id="btn">Save</button>')
    const onClick = track('click', { hasEventHandler: () => false })

    dispatch('#btn', new MouseEvent('click', { bubbles: true }))

    expect(onClick).toHaveBeenCalledOnce()
    expect(onClick.mock.calls[0][0].targetElement).toBe(document.querySelector('#btn'))
  })

  it.each([
    ['input', () => new Event('input', { bubbles: true })],
    ['keydown', () => new KeyboardEvent('keydown', { bubbles: true })],
  ])('does not call hasEventHandler for a %s event', (eventType, createEvent) => {
    render('<input id="field" />')
    const hasEventHandler = vi.fn(() => true)
    const callback = track(eventType, { hasEventHandler })

    dispatch('#field', createEvent())

    expect(callback).toHaveBeenCalledOnce()
    expect(hasEventHandler).not.toHaveBeenCalled()
  })

  it('does not swallow an error that the adapter throws', () => {
    render('<button id="btn">Save</button>')
    const bug = new Error('adapter bug')
    const onClick = track('click', {
      getComponentName: () => {
        throw bug
      },
    })
    // The browser reports an error thrown in a listener as an uncaught error
    // on window, which is how it reaches the console.
    const reported: unknown[] = []
    const onError = (e: ErrorEvent): void => {
      reported.push(e.error)
      e.preventDefault()
    }
    window.addEventListener('error', onError)

    try {
      dispatch('#btn', new MouseEvent('click', { bubbles: true }))
    } finally {
      window.removeEventListener('error', onError)
    }

    expect(reported).toEqual([bug])
    expect(onClick).not.toHaveBeenCalled()
  })
})
