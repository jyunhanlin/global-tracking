# global-tracking

## 0.7.0

### Minor Changes

- eda9a46: The core now asks an adapter about each related event type of a click. For a click on an element with no interactive tag or role, `hasEventHandler` is called with `click` and then with `mousedown`, `mouseup`, `pointerdown` and `pointerup`, and the core stops at the first `true`. The type of `Adapter` is the same.

  - An adapter that answers for the exact event type now makes more elements interactive: those with only a mouse-down, mouse-up, pointer-down or pointer-up handler. Expect more click events in your data.
  - An adapter that adds these event types itself still works. You can drop that code.
  - An adapter that ignores the event type, and the React and Vue adapters, track the same elements as before.

- d30c5c6: The rules for the last event, callback errors and scheduling values are now settled and written in the README. Changes you can see:

  - Inside a callback with no scheduling, `getLastEvent()` now returns the current event, not the one before it.
  - After `destroy()`, `getLastEvent()` returns `null`.
  - A callback that throws no longer stops the other listeners. The error is reported with `reportError`.
  - A `once` listener that throws is removed.
  - A listener that is removed during a dispatch no longer gets that event.
  - `Infinity` for `debounce`, `throttle` or `idle` now turns the option off.

### Patch Changes

- c54bd68: A `once` listener now removes its DOM listener from `document` after it fires, when no other callback for that event type remains. Before, the tracker kept the listener: it still found the target element, asked the adapter, and changed `getLastEvent()` on each later event of that type. Now a `once` listener that fired leaves the same state as an unsubscribe.

## 0.6.0

### Minor Changes

- 6f67cd0: The core entry's `init` takes an optional second argument: an adapter that you write. Use it on a UI framework other than React and Vue, or to make more elements interactive (for example `<div data-track>`). The core entry exports the `Adapter` type. All three methods (`hasEventHandler`, `getComponentName`, `getProps`) are optional. `init(config)` with no adapter works as before.

## 0.5.1

### Patch Changes

- d9a9716: The React adapter now reports the name of a `forwardRef` component as the component name. Before, it skipped the component and reported the name of the next named component that contains it. A `displayName` set on the `forwardRef` object takes priority over the name of the render function.

  An anonymous component (for example `forwardRef((props, ref) => ...)` or an anonymous function component) no longer gives an empty component name. The adapter skips it and reports the nearest named component that contains it.

## 0.5.0

### Minor Changes

- b4104a4: Add the `global-tracking/vue` entry. On a default Vue 3 production build, with no plugin and no build flag, each track event carries the component name and the target props, and an element with a Vue listener is an interactive element. `vue` (>=3.2.0) is an optional peer dependency.

## 0.4.1

### Patch Changes

- 9d04afd: Add `typesVersions` so TypeScript projects with `moduleResolution: node` (node10) find the types of `global-tracking/react`.

## 0.4.0

### Minor Changes

- 139acce: Rename the package from `react-global-tracking` to `global-tracking`, with two entries: `global-tracking` (framework-independent core) and `global-tracking/react` (core + React adapter).

  **Breaking changes**

  - The package name is now `global-tracking`. The `react-global-tracking` package is retired.
  - To keep the React behavior, import from `global-tracking/react`. The root entry `global-tracking` has no adapter: an element is interactive by tag or ARIA role only, and `componentName` / `targetProps` are always `null`.
  - `TrackEvent.fiber` and the `FiberInfo` type are removed. Use `TrackEvent.componentName` (was `fiber.componentName`) and `TrackEvent.targetProps` (was `fiber.props`).
  - `targetProps` holds the props of `targetElement` itself only. It is `null` when `targetElement` has no React fiber of its own. Before, the tracker could return an ancestor's props (for example an `<a>` from `dangerouslySetInnerHTML` inside a React `<div>` returned the `<div>`'s props).
  - The debug log prefix is now `[global-tracking]`.
  - `react` and `react-dom` are now optional peer dependencies.

## 0.3.0

### Minor Changes

- 8042637: Export the `SchedulingOptions` type (`debounce` / `throttle` / `idle`). `TrackerConfig` and `ListenerOptions` now extend it; their shape is unchanged.

  Fix pointer events reporting the wrong `targetElement` when the clicked element has no React fiber of its own (for example markup from `dangerouslySetInnerHTML`). The tracker now reports the ancestor that owns the React handler. Handler detection now walks at most 10 ancestors; before, it could reach about 20 levels through non-React markup.

  Update dev toolchain to latest (vitest 5.1, @vitest/coverage-v8 5.1, jsdom 30, @changesets/cli 3, tsdown 0.23, oxlint 1.91, oxfmt 0.76, simple-git-hooks 2.14). No runtime changes.

## 0.2.1

### Patch Changes

- Update dev toolchain to latest (typescript 7, tsdown 0.22, vitest 4.1, oxlint 1.73, oxfmt 0.58, jsdom 29) and CI action versions. No runtime changes.

## 0.2.0

### Minor Changes

- Add `idle` scheduling option via `requestIdleCallback` (with `setTimeout` fallback) and promote `debounce`/`throttle`/`idle` to global `TrackerConfig` with group-override semantics. Fix `once` option not working correctly with scheduled callbacks.

## 0.1.3

### Patch Changes

- Add react and react-dom as peer dependencies to explicitly declare runtime dependency on React

## 0.1.2

### Patch Changes

- fix: isIgnored now checks ancestors via closest(), fix fiber cache fall-through

## 0.1.0

### Minor Changes

- Initial release — automatic user interaction tracking for React apps with fiber-based component detection, support for pointer/form/ambient event categories, and debounce/throttle options.
