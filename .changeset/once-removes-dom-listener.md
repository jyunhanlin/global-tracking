---
'global-tracking': patch
---

A `once` listener now removes its DOM listener from `document` after it fires, when no other callback for that event type remains. Before, the tracker kept the listener: it still found the target element, asked the adapter, and changed `getLastEvent()` on each later event of that type. Now a `once` listener that fired leaves the same state as an unsubscribe.
