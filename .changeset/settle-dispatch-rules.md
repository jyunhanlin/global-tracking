---
'global-tracking': minor
---

The rules for the last event, callback errors and scheduling values are now settled and written in the README. Changes you can see:

- Inside a callback with no scheduling, `getLastEvent()` now returns the current event, not the one before it.
- After `destroy()`, `getLastEvent()` returns `null`.
- A callback that throws no longer stops the other listeners. The error is reported with `reportError`.
- A `once` listener that throws is removed.
- A listener that is removed during a dispatch no longer gets that event.
- `Infinity` for `debounce`, `throttle` or `idle` now turns the option off.
