export const EventCategory = {
  Pointer: 'pointer',
  Form: 'form',
  Ambient: 'ambient',
} as const

export type EventCategory = (typeof EventCategory)[keyof typeof EventCategory]

// One row per known DOM event type. Unknown event types fall back to Ambient.
// Framework handler names (e.g. React's onClick) live in each adapter.
const EVENT_CATEGORIES: Readonly<Record<string, EventCategory>> = {
  // Pointer
  click: EventCategory.Pointer,
  touchstart: EventCategory.Pointer,
  touchend: EventCategory.Pointer,

  // Form
  input: EventCategory.Form,
  change: EventCategory.Form,
  focus: EventCategory.Form,
  blur: EventCategory.Form,
  submit: EventCategory.Form,

  // Ambient
  scroll: EventCategory.Ambient,
  keydown: EventCategory.Ambient,
  keyup: EventCategory.Ambient,
  copy: EventCategory.Ambient,
  paste: EventCategory.Ambient,
  resize: EventCategory.Ambient,
  popstate: EventCategory.Ambient,
  hashchange: EventCategory.Ambient,
}

export function getEventCategory(eventType: string): EventCategory {
  return EVENT_CATEGORIES[eventType] ?? EventCategory.Ambient
}
