// React handler prop names that make an element interactive for an event type.
// Unknown event types have no handlers.
const REACT_HANDLERS: Readonly<Record<string, readonly string[]>> = {
  // click includes related mouse/pointer handlers because an element with only
  // onMouseDown (no onClick) is still interactive from a tracking perspective.
  click: ['onClick', 'onMouseDown', 'onMouseUp', 'onPointerDown', 'onPointerUp'],
  touchstart: ['onTouchStart'],
  touchend: ['onTouchEnd'],

  input: ['onChange', 'onInput'],
  change: ['onChange'],
  focus: ['onFocus'],
  blur: ['onBlur'],
  submit: ['onSubmit'],

  scroll: ['onScroll'],
  keydown: ['onKeyDown'],
  keyup: ['onKeyUp'],
  copy: ['onCopy'],
  paste: ['onPaste'],
}

export function getHandlersForEvent(eventType: string): readonly string[] {
  return REACT_HANDLERS[eventType] ?? []
}
