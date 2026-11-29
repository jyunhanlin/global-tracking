import { describe, it, expect } from 'vitest'
import { getHandlersForEvent } from './handlers'

describe('getHandlersForEvent', () => {
  it('returns onClick handlers for click', () => {
    const handlers = getHandlersForEvent('click')
    expect(handlers).toContain('onClick')
    expect(handlers).toContain('onPointerDown')
  })

  it('returns onChange/onInput for input', () => {
    const handlers = getHandlersForEvent('input')
    expect(handlers).toContain('onChange')
    expect(handlers).toContain('onInput')
  })

  it('returns empty array for unrecognized event types', () => {
    expect(getHandlersForEvent('custom-event')).toEqual([])
  })
})
