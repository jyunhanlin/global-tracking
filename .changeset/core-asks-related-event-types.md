---
'global-tracking': minor
---

The core now asks an adapter about each related event type of a click. For a click on an element with no interactive tag or role, `hasEventHandler` is called with `click` and then with `mousedown`, `mouseup`, `pointerdown` and `pointerup`, and the core stops at the first `true`. The type of `Adapter` is the same.

- An adapter that answers for the exact event type now makes more elements interactive: those with only a mouse-down, mouse-up, pointer-down or pointer-up handler. Expect more click events in your data.
- An adapter that adds these event types itself still works. You can drop that code.
- An adapter that ignores the event type, and the React and Vue adapters, track the same elements as before.
