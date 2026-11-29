import { describe, it, expect, beforeEach } from 'vitest'
import {
  getOwnFiber,
  resolveNearestFiber,
  resetFiberKeyCache,
  findComponentName,
  getFiberProps,
} from './fiber'

// === resolveNearestFiber ===

describe('resolveNearestFiber', () => {
  beforeEach(() => {
    resetFiberKeyCache()
  })

  it('returns null for element without fiber', () => {
    const el = document.createElement('div')
    expect(resolveNearestFiber(el)).toBeNull()
  })

  it('finds fiber with __reactFiber$ prefix (React 18+)', () => {
    const el = document.createElement('div')
    const fakeFiber = { type: 'div', memoizedProps: {} }
    ;(el as any)['__reactFiber$abc123'] = fakeFiber

    expect(resolveNearestFiber(el)).toBe(fakeFiber)
  })

  it('finds fiber with __reactInternalInstance$ prefix (React 16-17)', () => {
    const el = document.createElement('div')
    const fakeFiber = { type: 'div', memoizedProps: {} }
    ;(el as any)['__reactInternalInstance$xyz789'] = fakeFiber

    expect(resolveNearestFiber(el)).toBe(fakeFiber)
  })

  it('caches the discovered key prefix', () => {
    const el1 = document.createElement('div')
    const fiber1 = { type: 'div', memoizedProps: {} }
    ;(el1 as any)['__reactFiber$abc'] = fiber1

    const el2 = document.createElement('span')
    const fiber2 = { type: 'span', memoizedProps: {} }
    ;(el2 as any)['__reactFiber$abc'] = fiber2

    resolveNearestFiber(el1)
    expect(resolveNearestFiber(el2)).toBe(fiber2)
  })

  it('falls through to search when cached key does not match (multi-React-version)', () => {
    const el1 = document.createElement('div')
    const fiber1 = { type: 'div', memoizedProps: {} }
    ;(el1 as any)['__reactFiber$abc'] = fiber1

    const el2 = document.createElement('span')
    const fiber2 = { type: 'span', memoizedProps: {} }
    ;(el2 as any)['__reactFiber$xyz'] = fiber2

    resolveNearestFiber(el1) // caches __reactFiber$abc
    expect(resolveNearestFiber(el2)).toBe(fiber2) // should still find via __reactFiber$xyz
  })

  it('walks up parent elements when target has no fiber', () => {
    const parent = document.createElement('div')
    const child = document.createElement('span')
    parent.appendChild(child)

    const fakeFiber = { type: 'div', memoizedProps: {} }
    ;(parent as any)['__reactFiber$abc'] = fakeFiber

    expect(resolveNearestFiber(child)).toBe(fakeFiber)
  })

  it('stops walking after max depth (10 levels)', () => {
    let current = document.createElement('div')
    const root = current
    for (let i = 0; i < 15; i++) {
      const child = document.createElement('div')
      current.appendChild(child)
      current = child
    }

    const fakeFiber = { type: 'div', memoizedProps: {} }
    ;(root as any)['__reactFiber$abc'] = fakeFiber

    // child is 15 levels deep, should not find fiber (max 10)
    expect(resolveNearestFiber(current)).toBeNull()
  })
})

// === getOwnFiber ===

describe('getOwnFiber', () => {
  beforeEach(() => {
    resetFiberKeyCache()
  })

  it('returns the fiber attached to the element itself', () => {
    const el = document.createElement('div')
    const fakeFiber = { type: 'div', memoizedProps: {} }
    ;(el as any)['__reactFiber$abc'] = fakeFiber

    expect(getOwnFiber(el)).toBe(fakeFiber)
  })

  it('does not walk up to the parent fiber', () => {
    const parent = document.createElement('div')
    const child = document.createElement('span')
    parent.appendChild(child)
    ;(parent as any)['__reactFiber$abc'] = { type: 'div', memoizedProps: {} }

    expect(getOwnFiber(child)).toBeNull()
  })
})

// === findComponentName / getFiberProps ===

// Helper to create a fake fiber node structure
function createFiber(overrides: Record<string, unknown> = {}) {
  return {
    type: 'div',
    memoizedProps: {},
    return: null,
    ...overrides,
  }
}

describe('findComponentName', () => {
  it('extracts component name from function component', () => {
    const fiber = createFiber({ return: createFiber({ type: function MyButton() {} }) })
    expect(findComponentName(fiber)).toBe('MyButton')
  })

  it('extracts component name from class component', () => {
    class MyComponent {}
    const fiber = createFiber({ return: createFiber({ type: MyComponent }) })
    expect(findComponentName(fiber)).toBe('MyComponent')
  })

  it('extracts displayName when available', () => {
    const Component = () => {}
    Component.displayName = 'CustomName'
    const fiber = createFiber({ return: createFiber({ type: Component }) })
    expect(findComponentName(fiber)).toBe('CustomName')
  })

  it('skips host fibers to find the component name from an ancestor', () => {
    const appFiber = createFiber({ type: function App() {}, return: null })
    const divFiber = createFiber({ type: 'div', return: appFiber })
    const hostFiber = createFiber({ type: 'button', return: divFiber })
    expect(findComponentName(hostFiber)).toBe('App')
  })

  it('returns null when no component is found in the fiber tree', () => {
    const fiber = createFiber({ return: createFiber({ type: 'div', return: null }) })
    expect(findComponentName(fiber)).toBeNull()
  })
})

describe('getFiberProps', () => {
  it('returns the memoizedProps of the fiber itself', () => {
    const fiber = createFiber({
      memoizedProps: { 'data-track': 'btn' },
      return: createFiber({ type: function MyButton() {}, memoizedProps: { variant: 'primary' } }),
    })
    expect(getFiberProps(fiber)).toEqual({ 'data-track': 'btn' })
  })

  it('returns an empty object when memoizedProps is null', () => {
    expect(getFiberProps(createFiber({ memoizedProps: null }))).toEqual({})
  })
})
