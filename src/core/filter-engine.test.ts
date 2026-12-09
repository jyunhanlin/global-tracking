import { describe, it, expect, vi } from 'vitest'
import { findTargetElement } from './filter-engine'
import { type CompleteAdapter, noAdapter } from './adapter'

/** Reports a handler only on the given elements. */
function handlerAdapter(...withHandler: Element[]): CompleteAdapter {
  return {
    hasEventHandler: vi.fn((el: Element) => withHandler.includes(el)),
    getComponentName: () => null,
    getProps: () => null,
  }
}

/** Reports a handler for an element only for the event types listed for it, and records each call. */
function eventTypeAdapter(answers: ReadonlyMap<Element, readonly string[]>): CompleteAdapter {
  return {
    hasEventHandler: vi.fn(
      (el: Element, eventType: string) => answers.get(el)?.includes(eventType) ?? false,
    ),
    getComponentName: () => null,
    getProps: () => null,
  }
}

describe('findTargetElement', () => {
  function find(params: {
    target: Element
    ignoreSelectors?: readonly string[]
    eventType: string
    adapter?: CompleteAdapter
  }) {
    return findTargetElement({
      target: params.target,
      ignoreSelectors: params.ignoreSelectors ?? [],
      eventType: params.eventType,
      adapter: params.adapter ?? noAdapter,
    })
  }

  it('ignores an invalid selector in ignoreSelectors', () => {
    const el = document.createElement('button')
    document.body.appendChild(el)

    expect(find({ target: el, ignoreSelectors: ['!!!'], eventType: 'click' })).toBe(el)
    el.remove()
  })

  describe('Pointer events', () => {
    describe.each(['touchstart', 'touchend'])('%s', (eventType) => {
      it('does not track a plain div', () => {
        const el = document.createElement('div')
        document.body.appendChild(el)

        expect(find({ target: el, eventType })).toBeNull()
        el.remove()
      })

      it('returns the button around the target', () => {
        const button = document.createElement('button')
        const span = document.createElement('span')
        button.appendChild(span)
        document.body.appendChild(button)

        expect(find({ target: span, eventType })).toBe(button)
        button.remove()
      })
    })

    it('excludes aria-disabled="true" elements', () => {
      const el = document.createElement('div')
      el.setAttribute('role', 'button')
      el.setAttribute('aria-disabled', 'true')
      document.body.appendChild(el)

      expect(find({ target: el, eventType: 'click' })).toBeNull()
      el.remove()
    })

    it('returns interactive element (button)', () => {
      const el = document.createElement('button')
      document.body.appendChild(el)

      const result = find({ target: el, eventType: 'click' })
      expect(result).toBe(el)
      el.remove()
    })

    it('returns element with interactive ARIA role', () => {
      const el = document.createElement('div')
      el.setAttribute('role', 'button')
      document.body.appendChild(el)

      const result = find({ target: el, eventType: 'click' })
      expect(result).toBe(el)
      el.remove()
    })

    it('returns summary element as interactive', () => {
      const el = document.createElement('summary')
      document.body.appendChild(el)

      const result = find({ target: el, eventType: 'click' })
      expect(result).toBe(el)
      el.remove()
    })

    it('returns details element as interactive', () => {
      const el = document.createElement('details')
      document.body.appendChild(el)

      const result = find({ target: el, eventType: 'click' })
      expect(result).toBe(el)
      el.remove()
    })

    it.each(['menuitemcheckbox', 'menuitemradio', 'treeitem', 'gridcell', 'textbox', 'searchbox'])(
      'returns element with ARIA role "%s" as interactive',
      (role) => {
        const el = document.createElement('div')
        el.setAttribute('role', role)
        document.body.appendChild(el)

        const result = find({ target: el, eventType: 'click' })
        expect(result).toBe(el)
        el.remove()
      },
    )

    it('returns element the adapter reports as handling the event', () => {
      const el = document.createElement('div')
      document.body.appendChild(el)
      const adapter = handlerAdapter(el)

      const result = find({ target: el, eventType: 'click', adapter })
      expect(result).toBe(el)
      expect(adapter.hasEventHandler).toHaveBeenCalledWith(el, 'click')
      el.remove()
    })

    describe('related event types', () => {
      it('asks about click and then about each related event type of click, in order', () => {
        const el = document.createElement('div')
        document.body.appendChild(el)
        const adapter = eventTypeAdapter(new Map())

        expect(find({ target: el, eventType: 'click', adapter })).toBeNull()
        expect(vi.mocked(adapter.hasEventHandler).mock.calls.filter(([e]) => e === el)).toEqual([
          [el, 'click'],
          [el, 'mousedown'],
          [el, 'mouseup'],
          [el, 'pointerdown'],
          [el, 'pointerup'],
        ])
        el.remove()
      })

      it('returns an element with a handler for a related event type only, and stops asking about it', () => {
        const el = document.createElement('div')
        document.body.appendChild(el)
        const adapter = eventTypeAdapter(new Map([[el, ['mousedown']]]))

        expect(find({ target: el, eventType: 'click', adapter })).toBe(el)
        expect(adapter.hasEventHandler).toHaveBeenCalledTimes(2)
        expect(adapter.hasEventHandler).toHaveBeenNthCalledWith(1, el, 'click')
        expect(adapter.hasEventHandler).toHaveBeenNthCalledWith(2, el, 'mousedown')
        el.remove()
      })

      it('returns a child with a mouse-down handler inside a parent with a click handler', () => {
        const parent = document.createElement('div')
        const child = document.createElement('div')
        parent.appendChild(child)
        document.body.appendChild(parent)
        const adapter = eventTypeAdapter(
          new Map([
            [parent, ['click']],
            [child, ['mousedown']],
          ]),
        )

        expect(find({ target: child, eventType: 'click', adapter })).toBe(child)
        parent.remove()
      })

      it.each(['touchstart', 'touchend'])('asks about %s only', (eventType) => {
        const el = document.createElement('div')
        document.body.appendChild(el)
        const adapter = eventTypeAdapter(new Map())

        expect(find({ target: el, eventType, adapter })).toBeNull()
        expect(vi.mocked(adapter.hasEventHandler).mock.calls.filter(([e]) => e === el)).toEqual([
          [el, eventType],
        ])
        el.remove()
      })
    })

    it('returns the handler owner when the target itself has no handler', () => {
      // e.g. markup injected via dangerouslySetInnerHTML inside a div with onClick
      const owner = document.createElement('div')
      const injected = document.createElement('span')
      owner.appendChild(injected)
      document.body.appendChild(owner)

      const result = find({ target: injected, eventType: 'click', adapter: handlerAdapter(owner) })
      expect(result).toBe(owner)
      owner.remove()
    })

    it('does not track a plain div without an adapter', () => {
      const el = document.createElement('div')
      document.body.appendChild(el)

      expect(find({ target: el, eventType: 'click' })).toBeNull()
      el.remove()
    })

    it('walks up to find interactive ancestor', () => {
      const button = document.createElement('button')
      const span = document.createElement('span')
      button.appendChild(span)
      document.body.appendChild(button)

      const result = find({ target: span, eventType: 'click' })
      expect(result).toBe(button)
      button.remove()
    })

    it('walks up from SVG child to find interactive ancestor', () => {
      const button = document.createElement('button')
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
      svg.appendChild(path)
      button.appendChild(svg)
      document.body.appendChild(button)

      const result = find({ target: path, eventType: 'click' })
      expect(result).toBe(button)
      button.remove()
    })

    it('returns null for non-interactive element', () => {
      const el = document.createElement('div')
      document.body.appendChild(el)

      const result = find({ target: el, eventType: 'click' })
      expect(result).toBeNull()
      el.remove()
    })

    it('excludes ignored elements', () => {
      const el = document.createElement('button')
      el.className = 'no-track'
      document.body.appendChild(el)

      const result = find({ target: el, ignoreSelectors: ['.no-track'], eventType: 'click' })
      expect(result).toBeNull()
      el.remove()
    })

    it('excludes elements inside an ignored container', () => {
      const container = document.createElement('div')
      container.className = 'no-track'
      const button = document.createElement('button')
      container.appendChild(button)
      document.body.appendChild(container)

      const result = find({ target: button, ignoreSelectors: ['.no-track'], eventType: 'click' })
      expect(result).toBeNull()
      container.remove()
    })

    it('excludes disabled elements', () => {
      const el = document.createElement('button')
      el.setAttribute('disabled', '')
      document.body.appendChild(el)

      const result = find({ target: el, eventType: 'click' })
      expect(result).toBeNull()
      el.remove()
    })

    it('stops ancestor walk after 10 levels', () => {
      let current: HTMLElement = document.createElement('button')
      const root = current
      for (let i = 0; i < 15; i++) {
        const child = document.createElement('div')
        current.appendChild(child)
        current = child
      }
      document.body.appendChild(root)

      const result = find({ target: current, eventType: 'click' })
      expect(result).toBeNull()
      root.remove()
    })
  })

  describe('Form events', () => {
    describe.each(['input', 'change', 'focus', 'blur', 'submit'])('%s', (eventType) => {
      it('returns the target element directly', () => {
        const el = document.createElement('div')
        document.body.appendChild(el)

        expect(find({ target: el, eventType })).toBe(el)
        el.remove()
      })

      it('excludes disabled elements', () => {
        const el = document.createElement('input')
        el.setAttribute('disabled', '')
        document.body.appendChild(el)

        expect(find({ target: el, eventType })).toBeNull()
        el.remove()
      })
    })

    it('excludes aria-disabled="true" elements', () => {
      const el = document.createElement('div')
      el.setAttribute('aria-disabled', 'true')
      document.body.appendChild(el)

      expect(find({ target: el, eventType: 'change' })).toBeNull()
      el.remove()
    })

    it('excludes ignored elements', () => {
      const el = document.createElement('input')
      el.className = 'no-track'
      document.body.appendChild(el)

      const result = find({ target: el, ignoreSelectors: ['.no-track'], eventType: 'change' })
      expect(result).toBeNull()
      el.remove()
    })

    it('excludes elements inside an ignored container', () => {
      const container = document.createElement('div')
      container.className = 'no-track'
      const input = document.createElement('input')
      container.appendChild(input)
      document.body.appendChild(container)

      const result = find({ target: input, ignoreSelectors: ['.no-track'], eventType: 'input' })
      expect(result).toBeNull()
      container.remove()
    })
  })

  describe('Ambient events', () => {
    it('returns the target element directly', () => {
      const el = document.createElement('div')
      document.body.appendChild(el)

      const result = find({ target: el, eventType: 'scroll' })
      expect(result).toBe(el)
      el.remove()
    })

    it('excludes ignored elements', () => {
      const el = document.createElement('div')
      el.className = 'no-track'
      document.body.appendChild(el)

      const result = find({ target: el, ignoreSelectors: ['.no-track'], eventType: 'keydown' })
      expect(result).toBeNull()
      el.remove()
    })

    it('excludes elements inside an ignored container', () => {
      const container = document.createElement('div')
      container.className = 'no-track'
      const child = document.createElement('div')
      container.appendChild(child)
      document.body.appendChild(container)

      const result = find({ target: child, ignoreSelectors: ['.no-track'], eventType: 'scroll' })
      expect(result).toBeNull()
      container.remove()
    })

    it.each([
      'scroll',
      'keydown',
      'keyup',
      'copy',
      'paste',
      'resize',
      'popstate',
      'hashchange',
      'custom-event',
    ])('returns a disabled target for %s', (eventType) => {
      const el = document.createElement('div')
      el.setAttribute('disabled', '')
      document.body.appendChild(el)

      expect(find({ target: el, eventType })).toBe(el)
      el.remove()
    })
  })
})
