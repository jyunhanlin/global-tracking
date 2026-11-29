import { describe, it, expect, beforeEach } from 'vitest'
import { reactAdapter } from './adapter'
import { resetFiberKeyCache } from './fiber'

function attachFiber(el: Element, fiber: object): void {
  ;(el as any)['__reactFiber$test'] = fiber
}

function hostFiber(props: Record<string, unknown> | null, componentName?: string) {
  return {
    type: 'div',
    memoizedProps: props,
    return:
      componentName === undefined
        ? null
        : {
            type: { [componentName]: function () {} }[componentName],
            memoizedProps: {},
            return: null,
          },
  }
}

describe('reactAdapter', () => {
  beforeEach(() => {
    resetFiberKeyCache()
  })

  describe('hasEventHandler', () => {
    it('returns true when the own fiber has a handler for the event type', () => {
      const el = document.createElement('div')
      attachFiber(el, hostFiber({ onClick: () => {} }))
      expect(reactAdapter.hasEventHandler(el, 'click')).toBe(true)
    })

    it('accepts related handlers (onMouseDown for click)', () => {
      const el = document.createElement('div')
      attachFiber(el, hostFiber({ onMouseDown: () => {} }))
      expect(reactAdapter.hasEventHandler(el, 'click')).toBe(true)
    })

    it('returns false when the handler is not a function', () => {
      const el = document.createElement('div')
      attachFiber(el, hostFiber({ onClick: 'nope' }))
      expect(reactAdapter.hasEventHandler(el, 'click')).toBe(false)
    })

    it('returns false when memoizedProps is null', () => {
      const el = document.createElement('div')
      attachFiber(el, hostFiber(null))
      expect(reactAdapter.hasEventHandler(el, 'click')).toBe(false)
    })

    it('returns false for an event type without handler names', () => {
      const el = document.createElement('div')
      attachFiber(el, hostFiber({ onClick: () => {} }))
      expect(reactAdapter.hasEventHandler(el, 'resize')).toBe(false)
    })

    it("does not use an ancestor's handler", () => {
      const parent = document.createElement('div')
      const child = document.createElement('span')
      parent.appendChild(child)
      attachFiber(parent, hostFiber({ onClick: () => {} }))
      expect(reactAdapter.hasEventHandler(child, 'click')).toBe(false)
    })
  })

  describe('getComponentName', () => {
    it('returns the nearest component above the own fiber', () => {
      const el = document.createElement('button')
      attachFiber(el, hostFiber({}, 'SubmitButton'))
      expect(reactAdapter.getComponentName(el)).toBe('SubmitButton')
    })

    it('uses the nearest ancestor fiber when the element has none', () => {
      const parent = document.createElement('div')
      const child = document.createElement('a')
      parent.appendChild(child)
      attachFiber(parent, hostFiber({}, 'Card'))
      expect(reactAdapter.getComponentName(child)).toBe('Card')
    })

    it('returns null when no fiber is found', () => {
      expect(reactAdapter.getComponentName(document.createElement('div'))).toBeNull()
    })
  })

  describe('getProps', () => {
    it('returns the props of the own fiber', () => {
      const el = document.createElement('button')
      attachFiber(el, hostFiber({ 'data-track': 'submit' }, 'SubmitButton'))
      expect(reactAdapter.getProps(el)).toEqual({ 'data-track': 'submit' })
    })

    it('returns null when only an ancestor has a fiber', () => {
      const parent = document.createElement('div')
      const child = document.createElement('a')
      parent.appendChild(child)
      attachFiber(parent, hostFiber({ id: 'parent' }, 'Card'))
      expect(reactAdapter.getProps(child)).toBeNull()
    })
  })
})
