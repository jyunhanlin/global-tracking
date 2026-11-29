/**
 * Answers questions about an element on behalf of one UI framework.
 * Internal: neither entry exports it. Expect the shape to change when a
 * second adapter (Vue) is written.
 */
export interface Adapter {
  /** Rule 3 of "interactive element": the element itself handles this event type. */
  hasEventHandler(el: Element, eventType: string): boolean
  /** Becomes TrackEvent.componentName. */
  getComponentName(el: Element): string | null
  /** Becomes TrackEvent.targetProps. */
  getProps(el: Element): Readonly<Record<string, unknown>> | null
}

/** Used by the core entry: interactivity comes from tag or ARIA role only. */
export const noAdapter: Adapter = {
  hasEventHandler: () => false,
  getComponentName: () => null,
  getProps: () => null,
}
