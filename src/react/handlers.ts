// React handler prop names that make an element interactive for an event type.
// Only Pointer event types have rows, because the core asks hasEventHandler only
// for them (see Adapter in core/adapter.ts).
const REACT_HANDLERS: Readonly<Record<string, readonly string[]>> = {
  // click includes related mouse/pointer handlers because an element with only
  // onMouseDown (no onClick) is still interactive from a tracking perspective.
  click: ['onClick', 'onMouseDown', 'onMouseUp', 'onPointerDown', 'onPointerUp'],
  touchstart: ['onTouchStart'],
  touchend: ['onTouchEnd'],
}

export function getHandlersForEvent(eventType: string): readonly string[] {
  return REACT_HANDLERS[eventType] ?? []
}
