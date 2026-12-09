# global-tracking

Global user interaction tracking for any web page. It captures clicks, form events and ambient events through DOM event delegation. Optional adapters for React (16–19) and Vue (3.2 and later) add the component name and the props of the element the user acted on.

## Entries

The package has three entries. Each exports an `init` function and the same types. Only the core entry's `init` takes an adapter that you write (see [Custom adapter](#custom-adapter)), and only the core entry exports the `Adapter` type.

| Import                  | What you get                                                                                                                                                                                                                                                                                                       |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `global-tracking`       | The core only. Works on any page, with any framework or none. An element is interactive by tag or ARIA role. `componentName` and `targetProps` are `null`, unless you pass a [custom adapter](#custom-adapter).                                                                                                    |
| `global-tracking/react` | The core plus the React adapter. It reads React fibers to find the component name and the props of the target element, and it also treats an element with a React handler (for example `onClick`) as interactive.                                                                                                  |
| `global-tracking/vue`   | The core plus the Vue adapter. It reads the vnode tree that Vue keeps in memory to find the component name and the props of the target element, and it also treats an element with a Vue listener (for example `@click`) as interactive. It works on a default production build, with no plugin and no build flag. |

`react`, `react-dom` and `vue` (>=3.2.0) are optional peer dependencies. A core-only install needs none of them, and each adapter needs only its own framework.

## Features

- **Zero-config** — no provider or HOC needed
- **Framework-independent core** — use it on any page; add the React or Vue adapter, or write your own, when you want component data
- **React introspection** (`global-tracking/react`) — reports the nearest React component name and the target element's own React props (original types, not stringified)
- **Vue introspection** (`global-tracking/vue`) — the same data for Vue 3 apps, on a production build, with no change to the app
- **Smart filtering** — only tracks interactive elements (buttons, links, ARIA roles, and with an adapter, elements with framework handlers)
- **Three event categories** — Pointer, Form, and Ambient (see [Event categories](#event-categories))
- **Listener options** — debounce, throttle, idle (requestIdleCallback), once, CSS selector filtering
- **Global scheduling** — set default debounce, throttle, or idle at tracker level; per-listener overrides
- **Tree-shakeable** — ESM + CJS, zero runtime dependencies

## Install

```bash
npm install global-tracking
```

## Quick Start

React app:

```ts
import { init } from 'global-tracking/react'

const tracker = init()

// Track all clicks on interactive elements
const unsubscribe = tracker.on('click', (event) => {
  console.log(event.targetElement.tagName) // 'BUTTON'
  console.log(event.componentName) // 'SubmitButton' — nearest component that rendered the <button>
  console.log(event.targetProps) // { type: 'submit', onClick: [Function], ... } — the <button>'s own props
})

// Clean up
unsubscribe() // remove this listener
tracker.destroy() // remove all listeners and DOM bindings
```

Vue app (call it anywhere: before or after the app mounts):

```ts
import { init } from 'global-tracking/vue'

const tracker = init()

tracker.on('click', (event) => {
  console.log(event.componentName) // 'Card' — nearest named component that contains the element
  console.log(event.targetProps) // { class: 'btn', 'data-track': 'buy', onClick: [Function] }
})
```

Any other page:

```ts
import { init } from 'global-tracking'

const tracker = init()

tracker.on('click', (event) => {
  console.log(event.targetElement.tagName) // 'BUTTON'
  console.log(event.componentName) // null — no adapter
  console.log(event.targetProps) // null
})
```

## API

### `init(config?, adapter?): Tracker`

Creates a tracker instance. Only the core entry's `init` takes `adapter`; see [Custom adapter](#custom-adapter).

```ts
const tracker = init({
  enabled: true,
  ignoreSelectors: ['.no-track', '[data-private]'],
  debug: false,
  debounce: 300, // global default: debounce all callbacks by 300ms
  // throttle: 200,            // or throttle (mutually exclusive with debounce/idle)
  // idle: 2000,               // or idle via requestIdleCallback (mutually exclusive)
})
```

| Option            | Type       | Description                                                                     |
| ----------------- | ---------- | ------------------------------------------------------------------------------- |
| `enabled`         | `boolean`  | Toggle tracking on/off (default: `true`)                                        |
| `ignoreSelectors` | `string[]` | CSS selectors to exclude from tracking                                          |
| `debug`           | `boolean`  | Log events to `console.debug` (default: `false`)                                |
| `debounce`        | `number`   | Global default: debounce all callbacks (ms)                                     |
| `throttle`        | `number`   | Global default: throttle all callbacks (ms)                                     |
| `idle`            | `number`   | Global default: defer all callbacks via `requestIdleCallback` with timeout (ms) |

`debounce`, `throttle`, and `idle` are mutually exclusive — priority: `debounce` > `throttle` > `idle`.

An option is on only when its value is a finite number greater than 0. `0`, a negative number, `NaN` and `Infinity` turn that option off. When more than one option is on, the priority decides: `{ debounce: 0, throttle: 200 }` throttles.

### `tracker.on(eventType, callback, options?): unsubscribe`

Register a listener for a DOM event type. Returns an unsubscribe function.

```ts
// Basic
tracker.on('click', (event) => { ... })

// With options
tracker.on('scroll', handler, { throttle: 200 })
tracker.on('input', handler, { debounce: 300 })
tracker.on('click', handler, { once: true })
tracker.on('click', handler, { selector: 'nav a' })
```

**Options:**

| Option     | Type      | Description                                                                                                                             |
| ---------- | --------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `debounce` | `number`  | Debounce the callback by the given milliseconds                                                                                         |
| `throttle` | `number`  | Throttle the callback by the given milliseconds                                                                                         |
| `idle`     | `number`  | Defer callback via `requestIdleCallback` with the given timeout in milliseconds. Falls back to `setTimeout` in unsupported environments |
| `once`     | `boolean` | Automatically unsubscribe after the first invocation                                                                                    |
| `selector` | `string`  | Only fire the callback when the target matches the CSS selector (global `ignoreSelectors` is still applied first)                       |

`debounce`, `throttle`, and `idle` are mutually exclusive (priority: `debounce` > `throttle` > `idle`). When a listener sets any of these, it overrides the global scheduling config entirely. Use `{ debounce: 0 }`, `{ throttle: 0 }`, or `{ idle: 0 }` to explicitly opt out of a global default.

An option is on only when its value is a finite number greater than 0. `0`, a negative number, `NaN` and `Infinity` turn that option off. When more than one option is on, the priority decides: `{ debounce: 0, throttle: 200 }` throttles.

Multiple listeners can be registered for the same event type — each fires independently, similar to `addEventListener`.

A callback that throws does not stop the other listeners. The tracker reports the error with `reportError`, so it reaches the console and `window.onerror`. In a browser with no `reportError`, the tracker throws the error again from a `setTimeout`. An error from an adapter method follows a different rule: see [Custom adapter](#custom-adapter).

A `once` listener that throws counts as called, and the tracker removes it.

A listener that is removed while an event is dispatched does not get that event. A listener that is added during a dispatch does not get it either.

### Global Scheduling

Set a default scheduling strategy at the tracker level. Per-listener options override the global config as a group — setting any scheduling option on a listener ignores all global scheduling.

```ts
const tracker = init({ idle: 2000 })

// All listeners inherit idle: 2000
tracker.on('click', cb) // idle 2000ms
tracker.on('scroll', cb) // idle 2000ms

// Per-listener override (group override — global idle ignored)
tracker.on('input', cb, { debounce: 300 }) // debounce 300ms

// Explicit opt-out
tracker.on('click', importantCb, { idle: 0 }) // sync execution
```

### `tracker.getLastEvent(): TrackEvent | null`

Returns the last event: the most recent track event that the tracker made, or `null` when there is none.

- The tracker makes a track event only for an event type that has a listener.
- A listener's `selector` does not change the last event.
- Inside a callback, `getLastEvent()` is the event that the callback got, or a newer one.
- After `destroy()`, it returns `null`.

Useful with `visibilitychange` or `beforeunload` to capture the last event before the user leaves:

```ts
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    const last = tracker.getLastEvent()
    if (last) {
      navigator.sendBeacon(
        '/analytics',
        JSON.stringify({
          component: last.componentName,
          element: last.targetElement.tagName,
        }),
      )
    }
  }
})
```

### `tracker.destroy()`

Removes all listeners and DOM event bindings. The tracker instance is inert after this call, and `getLastEvent()` returns `null`.

## TrackEvent

Each callback receives a `TrackEvent`:

```ts
interface TrackEvent {
  nativeEvent: Event // original DOM event
  targetElement: Element // resolved target element (may differ from nativeEvent.target)
  componentName: string | null // nearest component that rendered targetElement
  targetProps: Readonly<Record<string, unknown>> | null // props passed to targetElement itself (original types)
}
```

With the core entry (`global-tracking`) and no adapter, `componentName` and `targetProps` are always `null`. With a [custom adapter](#custom-adapter), they are what its `getComponentName` and `getProps` return.

With `global-tracking/react`:

- `componentName` is the name of the nearest named function, class or `forwardRef` component above `targetElement`. When `targetElement` has no React fiber of its own (for example markup from `dangerouslySetInnerHTML`), the lookup starts from its nearest ancestor that has one, at most 10 levels up.
- `targetProps` holds the props React passed to `targetElement` itself, not the props of the component named in `componentName`. When `targetElement` has no React fiber of its own, `targetProps` is `null`. It never holds an ancestor's props.

With `global-tracking/vue`:

- `componentName` is the name of the nearest named component that contains `targetElement` in the rendered tree. Content passed into a slot reports the component that receives it: for a button written inside `<Card>`, the name is `Card`. Components without a name and Vue's own `Transition`, `TransitionGroup` and `KeepAlive` are skipped. The name is `name`, then the name the compiler infers for `<script setup>` from the file name; for a function component, `displayName`, then the function name. A template-only component (no `<script>`) has no name in a production build.
- `targetProps` holds the props of the element's own vnode, including attributes and listeners that a parent put on a component's root element. It is `{}` for an element that Vue rendered without props, and `null` for an element that Vue did not render (`v-html` content, a node inserted by another script) or for an element in a long run of static markup that the compiler turned into one HTML string. For those elements, `componentName` comes from the nearest ancestor that Vue rendered.
- When the adapter is not sure which vnode an element belongs to, `targetProps` is `null`. It never holds the props of a different element.

To attach rich data, put it on the element: `<div onClick={...} data-tracking-payload={{ feature: 'card', index: 0 }}>` gives you the object as-is in `targetProps`, which avoids the `[object Object]` problem of HTML `data-*` attributes.

The library intentionally keeps `TrackEvent` minimal — use `nativeEvent` and `targetElement` to extract any DOM information you need.

## Event categories

Each event type belongs to a category. The category decides how `targetElement` is resolved and which elements are skipped.

| Category | Event types                                                                                                 | `targetElement`                                                                                                                      | Skips disabled elements |
| -------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ----------------------- |
| Pointer  | `click`, `touchstart`, `touchend`                                                                           | Nearest interactive element, walking up at most 10 ancestors from the event target. No interactive element found → event not tracked | Yes                     |
| Form     | `input`, `change`, `focus`, `blur`, `submit`                                                                | The event target                                                                                                                     | Yes                     |
| Ambient  | `scroll`, `keydown`, `keyup`, `copy`, `paste`, `resize`, `popstate`, `hashchange`, and any other event type | The event target                                                                                                                     | No                      |

An element is **interactive** when:

1. it is a `button`, `a`, `input`, `select`, `textarea`, `summary`, or `details` element, or
2. it has an interactive ARIA `role` (for example `button`, `link`, `menuitem`, `tab`, `checkbox`), or
3. with an adapter only: the element itself has a framework handler for the event type or for one of its related event types (for a custom adapter: its `hasEventHandler` returns `true`). A handler on an ancestor does not make a child interactive.

A **related event type** is an event type whose handler also makes an element interactive for another event type. `click` has four: `mousedown`, `mouseup`, `pointerdown` and `pointerup`. `touchstart` and `touchend` have none. This is a rule of the core, and it applies to every adapter, also one that you write. So for a click, the click handler and the mouse-down, mouse-up, pointer-down and pointer-up handlers count (`onClick`, `onMouseDown`, ... in React; `@click`, `@mousedown`, ... in Vue, with or without `.once`, `.capture` or `.passive`).

With the core entry and no adapter, a `<div onClick={...}>` or `<div @click="...">` without a tag or role match is not tracked. Give it `role="button"` or use an adapter.

An element is **disabled** when it has the `disabled` attribute or `aria-disabled="true"`. `ignoreSelectors` applies to every category and also matches ancestors.

## Adapters

An adapter reads what its framework keeps on DOM elements or in memory. The React and Vue adapters import nothing from their framework.

Limits for the React and Vue adapters:

- No page that mixes frameworks. One tracker has one adapter; two `init()` calls on one page (for example from `global-tracking/react` and `global-tracking/vue`) report each event twice.
- Each adapter depends on framework internals. A future framework release can change them.

### React

The React adapter reads the fiber that React puts on each element it renders.

- `componentName`: the nearest function, class or `forwardRef` component above the target element. A `displayName` wins over the function name. An anonymous component is skipped.
- `targetProps`: the props of the target element's own fiber, with their original types.
- Interactive element: the element's own props have a handler for the event type or for one of its [related event types](#event-categories). For `click` this is `onClick`, `onMouseDown`, `onMouseUp`, `onPointerDown` or `onPointerUp`. A handler on an ancestor does not count.

Supported: React 16 to 19, `forwardRef`, `memo(forwardRef(...))`, and markup without its own fiber (for example from `dangerouslySetInnerHTML`).

Limits:

- Markup without its own fiber gets the `componentName` of its nearest React ancestor, but its `targetProps` is `null`.
- The search for the nearest fiber stops after 10 parent elements, and the search for a component name stops after 50 fibers. Past these limits the value is `null`.
- The tests render with React 19. For React 16 to 18, only the lookup of the fiber property is tested.
- Internals used: the `__reactFiber$` and `__reactInternalInstance$` properties, and the fiber fields `type`, `memoizedProps` and `return`.

### Vue

A production build of Vue puts no component data on DOM elements. So the Vue adapter finds each app from its mount container, walks the vnode tree that Vue keeps in memory, and keeps an index from element to component. See [ADR-0002](docs/adr/0002-vue-adapter-reads-the-vnode-tree.md).

Supported: Vue 3.2 or later, development and production builds, Teleport, components with more than one root element, KeepAlive, Suspense, TransitionGroup, apps rendered on the server and hydrated, apps that mount after `init()`, and several apps on one page.

Limits:

- No Vapor mode, no Vue 2.
- No custom elements and no shadow DOM.
- After a re-render, Vue's production build drops the DOM reference of static children. The adapter then matches child vnodes to child nodes by position, as Vue's SSR hydration does, and reports `null` when the match is not sure. If another script changed the DOM, a production build can give `null` where a development build still gives the props.
- Vue has no marker on its transition components, so the adapter skips them by name. A component of your own named `Transition`, `BaseTransition` or `TransitionGroup` is skipped too.
- Internals used: `__vue_app__`, `_vnode`, `subTree`, `suspense.activeBranch` and the `_vei` listener record.
- Cost: the first event on an element that the index does not know rebuilds the index. Measured once in desktop Chrome on the playground's Vue page (about 30,000 elements, one component with 10,000 rows): a rebuild took about 21 ms, and a lookup with the index took about 2 ms. ADR-0002 has earlier numbers from headless Chrome. Neither is from a real user device. Use the playground's Vue page to measure your own case.

### Custom adapter

On another UI framework (for example Svelte, Solid, Preact or Lit), write your own adapter and pass it to `init` from the core entry as the second argument. Every method is optional. For a method you leave out, the tracker behaves as it does with no adapter.

```ts
import { init, type Adapter } from 'global-tracking'

// Track any element with a data-track attribute, and report the attribute value as the component name.
const adapter: Adapter = {
  hasEventHandler: (el) => el.hasAttribute('data-track'),
  // closest: a native <button> inside a data-track wrapper also gets the name.
  getComponentName: (el) => el.closest('[data-track]')?.getAttribute('data-track') ?? null,
}

const tracker = init({}, adapter)

tracker.on('click', (event) => {
  console.log(event.componentName) // 'save' for a click inside <div data-track="save">
})
```

| Method                           | What it does                                                                  |
| -------------------------------- | ----------------------------------------------------------------------------- |
| `hasEventHandler(el, eventType)` | Returns `true` when `el` itself handles `eventType`. `el` is then interactive |
| `getComponentName(el)`           | Becomes `componentName`                                                       |
| `getProps(el)`                   | Becomes `targetProps`                                                         |

An adapter must follow four rules. The core does not check them.

1. `hasEventHandler` describes the element itself. Do not look at ancestors: the core walks them already, so an adapter that looks at them makes the wrong element the target element.
2. `getProps` describes the element itself.
3. `getComponentName` can look at ancestors.
4. `hasEventHandler` answers for the event type that the core asks about, and for that one only. Do not add [related event types](#event-categories) yourself: the core asks about each of them. So `eventType` can differ from the type of the DOM event that occurred.

How the core uses an adapter:

- The core asks `hasEventHandler` only for Pointer events, and only after the tag and ARIA role checks fail. So an adapter can add interactive elements, but it cannot remove one. To exclude an element, use `ignoreSelectors`.
- For a click, the core asks about `click` first and then about each related event type. It stops at the first `true`.
- For one track event, the core calls `getComponentName` and then `getProps` with the same element, in the same task. An adapter with a slow lookup can keep the result of the first call for the second.
- The core does not catch an error that an adapter method throws. The error reaches the console, and no callback runs for that event.

Limit: you cannot combine a custom adapter with the React or Vue adapter. The `init` of `global-tracking/react` and `global-tracking/vue` takes no adapter.

## TypeScript

All three entries export the same public types. The core entry also exports `Adapter`:

```ts
import type {
  Tracker,
  TrackerConfig,
  ListenerOptions,
  SchedulingOptions, // { debounce?, throttle?, idle? } — shared by TrackerConfig and ListenerOptions
  TrackEvent,
  TrackCallback,
} from 'global-tracking' // or 'global-tracking/react', 'global-tracking/vue'

import type { Adapter } from 'global-tracking' // core entry only
```

## Development

```bash
pnpm install
pnpm test            # run tests
pnpm test:watch      # watch mode
pnpm test:coverage   # coverage report (80% threshold)
pnpm lint            # oxlint
pnpm format          # oxfmt (write)
pnpm format:check    # oxfmt (check only)
pnpm typecheck       # tsc --noEmit
pnpm build           # ESM + CJS + .d.ts via tsdown
```

The Vue tests run on the Vue production build, and a second time on Vue 3.2, in the same run (see `vitest.config.ts`).

The playground has a React page and a Vue page. The Vue page shows each track event and the lookup time:

```bash
pnpm build && cd playground && pnpm install && pnpm build && pnpm exec vite preview
# open /vue.html
```

## License

MIT
