---
'global-tracking': minor
---

The core entry's `init` takes an optional second argument: an adapter that you write. Use it on a UI framework other than React and Vue, or to make more elements interactive (for example `<div data-track>`). The core entry exports the `Adapter` type. All three methods (`hasEventHandler`, `getComponentName`, `getProps`) are optional. `init(config)` with no adapter works as before.
