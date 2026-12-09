# Global Tracking

Reports user interactions on a web page, together with what the page's UI framework knows about the element the user acted on.

## Language

**Core**:
The framework-independent part of the library. It works on its own, without knowing which UI framework rendered the page.
_Avoid_: base, vanilla, engine

**Adapter**:
The part that answers questions about an element on behalf of a UI framework, or of rules that the page owner defines. The library includes one for React and one for Vue, and a user can supply their own. A tracker has at most one adapter.
_Avoid_: plugin, integration, binding, introspector

**Track event**:
One reported user interaction: the DOM event, its target element, and what the adapter knows about that element.
_Avoid_: tracking event, interaction

**Last event**:
The most recent track event that a tracker made, whether or not a callback received it. A tracker that was destroyed has none.
_Avoid_: last interaction, latest event, previous event

**Target element**:
The element a track event describes. It can differ from the element where the DOM event happened.
_Avoid_: trackable element, source element

**Component name**:
The name of the nearest named component that contains the target element in the rendered tree; components that the framework itself supplies are skipped. For an element passed into another component, this is the receiving component, not the one whose code wrote the element.
_Avoid_: fiber name, owner

**Target props**:
The props the framework passed to the target element itself. They are not the props of the component that the component name refers to.
_Avoid_: fiber props, component props, element props

**Event category**:
The group an event type belongs to: Pointer, Form or Ambient. The category decides how the target element is found and which elements are skipped.
_Avoid_: event kind, event group

**Interactive element**:
An element a user is meant to act on: a native control, an element with an interactive ARIA role, or an element the adapter reports as handling the event type or one of its related event types.
_Avoid_: clickable element, trackable element

**Related event type**:
An event type whose handler also makes an element interactive for another event type. Click has four: mouse-down, mouse-up, pointer-down and pointer-up.
_Avoid_: click-related event, alias, companion event
