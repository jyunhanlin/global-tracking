// The React handler prop name for each event type. Only Pointer event types and
// the related event types of click have rows, because the core asks
// hasEventHandler only about them (see Adapter in core/adapter.ts).
const REACT_HANDLERS: Readonly<Record<string, string>> = {
  click: 'onClick',
  mousedown: 'onMouseDown',
  mouseup: 'onMouseUp',
  pointerdown: 'onPointerDown',
  pointerup: 'onPointerUp',
  touchstart: 'onTouchStart',
  touchend: 'onTouchEnd',
}

export function getHandlerForEvent(eventType: string): string | null {
  return REACT_HANDLERS[eventType] ?? null
}
