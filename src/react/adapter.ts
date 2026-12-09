import type { CompleteAdapter } from '../core/adapter'
import { createFiberLookup, findComponentName, getFiberProps } from './fiber'
import { getHandlersForEvent } from './handlers'

export function createReactAdapter(): CompleteAdapter {
  const fibers = createFiberLookup()

  return {
    // Must use el's own fiber: the filter engine already walks ancestors, and a
    // nearest-fiber lookup would attribute an ancestor's handler to a non-React child.
    hasEventHandler(el, eventType) {
      const handlers = getHandlersForEvent(eventType)
      if (handlers.length === 0) return false

      const fiber = fibers.own(el)
      if (fiber === null) return false

      const props = getFiberProps(fiber)
      return handlers.some((handler) => typeof props[handler] === 'function')
    },

    // Context lookup: markup without its own fiber (e.g. from dangerouslySetInnerHTML)
    // still belongs to the component that rendered its nearest React ancestor.
    getComponentName(el) {
      const fiber = fibers.nearest(el)
      return fiber === null ? null : findComponentName(fiber)
    },

    // Own fiber only: targetProps must describe targetElement itself, never an ancestor.
    getProps(el) {
      const fiber = fibers.own(el)
      return fiber === null ? null : getFiberProps(fiber)
    },
  }
}
