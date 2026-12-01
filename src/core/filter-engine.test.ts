import { describe, it, expect, vi } from 'vitest'
import { findTargetElement, isIgnored, isDisabled } from './filter-engine'
import { type CompleteAdapter, noAdapter } from './adapter'

/** Reports a handler only on the given elements. */
function handlerAdapter(...withHandler: Element[]): CompleteAdapter {
  return {
    hasEventHandler: vi.fn((el: Element) => withHandler.includes(el)),
    getComponentName: () => null,
    getProps: () => null,
  }
}

describe('isIgnored', () => {
  it('returns true when element matches ignoreSelector', () => {
    const el = document.createElement('button')
    el.className = 'no-track'
    document.body.appendChild(el)

    expect(isIgnored(el, ['.no-track'])).toBe(true)
    el.remove()
  })

  it('returns false when element does not match', () => {
    const el = document.createElement('button')
    document.body.appendChild(el)

    expect(isIgnored(el, ['.no-track'])).toBe(false)
    el.remove()
  })

  it('returns false for invalid CSS selector', () => {
    const el = document.createElement('button')
    document.body.appendChild(el)

    expect(isIgnored(el, ['[invalid'])).toBe(false)
    el.remove()
  })

  it('returns true when element is inside an ignored container', () => {
    const container = document.createElement('div')
    container.className = 'no-track'
    const child = document.createElement('input')
    container.appendChild(child)
    document.body.appendChild(container)

    expect(isIgnored(child, ['.no-track'])).toBe(true)
    container.remove()
  })
})

describe('isDisabled', () => {
  it('returns true for disabled attribute', () => {
    const el = document.createElement('button')
    el.setAttribute('disabled', '')
    expect(isDisabled(el)).toBe(true)
  })

  it('returns true for aria-disabled="true"', () => {
    const el = document.createElement('div')
    el.setAttribute('aria-disabled', 'true')
    expect(isDisabled(el)).toBe(true)
  })

  it('returns false for enabled elements', () => {
    const el = document.createElement('button')
    expect(isDisabled(el)).toBe(false)
  })
})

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

  describe('Pointer events', () => {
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
    it('returns the target element directly', () => {
      const el = document.createElement('input')
      document.body.appendChild(el)

      const result = find({ target: el, eventType: 'input' })
      expect(result).toBe(el)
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

    it('excludes disabled elements', () => {
      const el = document.createElement('input')
      el.setAttribute('disabled', '')
      document.body.appendChild(el)

      const result = find({ target: el, eventType: 'focus' })
      expect(result).toBeNull()
      el.remove()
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

    it('does NOT exclude disabled elements', () => {
      const el = document.createElement('div')
      el.setAttribute('disabled', '')
      document.body.appendChild(el)

      const result = find({ target: el, eventType: 'scroll' })
      expect(result).toBe(el)
      el.remove()
    })
  })
})
