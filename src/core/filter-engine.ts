import type { CompleteAdapter } from './adapter'
import { safeClosest } from './utils/safe-selector'

const EventCategory = {
  Pointer: 'pointer',
  Form: 'form',
  Ambient: 'ambient',
} as const

type EventCategory = (typeof EventCategory)[keyof typeof EventCategory]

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

// Event types whose handler also makes an element interactive for the event
// type of the row (GLOSSARY.md: related event type; ADR-0003). An event type
// with no row has none. The core asks the adapter about each one, in this order.
const RELATED_EVENT_TYPES: Readonly<Record<string, readonly string[]>> = {
  click: ['mousedown', 'mouseup', 'pointerdown', 'pointerup'],
}

const INTERACTIVE_TAGS = new Set([
  'BUTTON',
  'A',
  'INPUT',
  'SELECT',
  'TEXTAREA',
  'SUMMARY',
  'DETAILS',
])

const INTERACTIVE_ROLES = new Set([
  // Original widget roles
  'button',
  'link',
  'menuitem',
  'tab',
  'checkbox',
  'radio',
  'combobox',
  'listbox',
  'option',
  'switch',
  'slider',
  'spinbutton',
  // Composite widget variants
  'menuitemcheckbox',
  'menuitemradio',
  'treeitem',
  'gridcell',
  // Input widget roles
  'textbox',
  'searchbox',
])

const MAX_ANCESTOR_DEPTH = 10

interface FindTargetParams {
  readonly target: Element
  readonly ignoreSelectors: readonly string[]
  readonly eventType: string
  readonly adapter: CompleteAdapter
}

/** Returns the target element of a track event, or null if the event is not tracked. */
export function findTargetElement(params: FindTargetParams): Element | null {
  const { target, ignoreSelectors, eventType, adapter } = params
  if (isIgnored(target, ignoreSelectors)) return null

  switch (getEventCategory(eventType)) {
    case EventCategory.Pointer:
      return findPointerTarget(target, eventType, adapter)
    case EventCategory.Form:
      return isDisabled(target) ? null : target
    case EventCategory.Ambient:
      return target
  }
}

function getEventCategory(eventType: string): EventCategory {
  return EVENT_CATEGORIES[eventType] ?? EventCategory.Ambient
}

function findPointerTarget(
  target: Element,
  eventType: string,
  adapter: CompleteAdapter,
): Element | null {
  let current: Element | null = target
  let depth = 0

  while (current !== null && depth <= MAX_ANCESTOR_DEPTH) {
    if (isDisabled(current)) return null
    if (isInteractive(current, eventType, adapter)) return current

    current = current.parentElement
    depth++
  }

  return null
}

function isInteractive(el: Element, eventType: string, adapter: CompleteAdapter): boolean {
  // 1. Semantic tag
  if (INTERACTIVE_TAGS.has(el.tagName)) return true

  // 2. ARIA role
  const role = el.getAttribute('role')
  if (role !== null && INTERACTIVE_ROLES.has(role)) return true

  // 3. The adapter reports that el itself handles the event type or one of its
  // related event types. The caller already walks ancestors, so the adapter
  // must not look above el.
  return (
    adapter.hasEventHandler(el, eventType) ||
    getRelatedEventTypes(eventType).some((related) => adapter.hasEventHandler(el, related))
  )
}

function getRelatedEventTypes(eventType: string): readonly string[] {
  return RELATED_EVENT_TYPES[eventType] ?? []
}

function isIgnored(element: Element, ignoreSelectors: readonly string[]): boolean {
  return ignoreSelectors.some((selector) => safeClosest(element, selector))
}

function isDisabled(el: Element): boolean {
  return el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true'
}
