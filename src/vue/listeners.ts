// Vue keeps the listeners it attached in a record on the element: a Symbol
// described as `_vei` from 3.3, the string key `_vei` up to 3.2. Keys are the
// raw prop names (`onClick`, `onClickOnce`, ...); a removed listener stays as a
// key with an undefined value.

// A click counts as handled by an element with any of these, as in the React adapter.
const CLICK_RELATED = ['click', 'mousedown', 'mouseup', 'pointerdown', 'pointerup']

// The modifiers that Vue turns into a suffix of the prop name.
const MODIFIER_SUFFIX = /(?:Once|Passive|Capture)$/
const MODIFIER_ONLY = /^(?:Once|Passive|Capture)$/

/** True when Vue attached a listener for `eventType` on `el` itself. */
export function hasVueListener(el: Element, eventType: string): boolean {
  const record = getListenerRecord(el)
  if (record === null) return false

  const events = eventType === 'click' ? CLICK_RELATED : [eventType]
  return Object.keys(record).some((key) => record[key] != null && events.includes(eventNameOf(key)))
}

function getListenerRecord(el: Element): Record<string, unknown> | null {
  const legacy = (el as { _vei?: Record<string, unknown> })._vei
  if (legacy != null) return legacy
  for (const symbol of Object.getOwnPropertySymbols(el)) {
    if (symbol.description === '_vei') {
      return (el as unknown as Record<symbol, Record<string, unknown>>)[symbol]
    }
  }
  return null
}

/** `onClickOnceCapture` → `click`. */
function eventNameOf(key: string): string {
  let name = key.slice(2)
  // As Vue's own parser: an event named `once` (prop `onOnce`) keeps its name.
  while (MODIFIER_SUFFIX.test(name) && !MODIFIER_ONLY.test(name)) {
    name = name.replace(MODIFIER_SUFFIX, '')
  }
  // `on:Name` (an event name with upper case) stays as `:name`, so it never
  // agrees with a DOM event type, as in Vue.
  return name.toLowerCase()
}
