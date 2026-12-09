/**
 * Answers questions about an element on behalf of a UI framework, or of rules
 * that the page owner defines. Pass one
 * as the second argument of `init` from the core entry. Every method is
 * optional: for a method you leave out, the tracker behaves as it does with no
 * adapter.
 *
 * Rules (the core does not check them):
 * 1. `hasEventHandler` describes `el` itself. The core walks the ancestors;
 *    an adapter that also looks at ancestors makes the wrong element the
 *    target element.
 * 2. `getProps` describes `el` itself.
 * 3. `getComponentName` can look at ancestors.
 * 4. `hasEventHandler` answers for the event type that the core asks about,
 *    and for that one only. Do not add related event types yourself: the core
 *    asks about each of them. So the event type can differ from the type of
 *    the DOM event that occurred.
 *
 * The core asks `hasEventHandler` only for Pointer events, and only after the
 * tag and ARIA role checks fail. So an adapter can add interactive elements but
 * cannot remove one: use `ignoreSelectors` for that. For a click, the core
 * asks about `click` first and then about each related event type
 * (`mousedown`, `mouseup`, `pointerdown`, `pointerup`). It stops at the
 * first `true`.
 *
 * For one track event, the core calls `getComponentName` and then `getProps`
 * with the same element, in the same task. The core does not catch an error
 * that a method throws.
 */
export interface Adapter {
  /** Rule 3 of "interactive element": the element itself handles this event type (adapter rule 4 above). */
  hasEventHandler?(el: Element, eventType: string): boolean
  /** Becomes TrackEvent.componentName. */
  getComponentName?(el: Element): string | null
  /** Becomes TrackEvent.targetProps. */
  getProps?(el: Element): Readonly<Record<string, unknown>> | null
}

/** An adapter with every method: what the tracker and filter engine use. */
export type CompleteAdapter = Required<Adapter>

/** Used by the core entry: interactivity comes from tag or ARIA role only. */
export const noAdapter: CompleteAdapter = {
  hasEventHandler: () => false,
  getComponentName: () => null,
  getProps: () => null,
}

/** Fills each method that adapter leaves out with the no-adapter behavior. */
export function completeAdapter(adapter: Adapter): CompleteAdapter {
  // bind, not spread: an adapter written as a class keeps its methods on the
  // prototype, and they need `this`.
  return {
    hasEventHandler: adapter.hasEventHandler?.bind(adapter) ?? noAdapter.hasEventHandler,
    getComponentName: adapter.getComponentName?.bind(adapter) ?? noAdapter.getComponentName,
    getProps: adapter.getProps?.bind(adapter) ?? noAdapter.getProps,
  }
}
