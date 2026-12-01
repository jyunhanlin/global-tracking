# Vue adapter reads the vnode tree

The Vue adapter must give a component name and target props in a default production build, with no change to the app. A production build of Vue 3 puts no component data on DOM elements: `__vnode` and `__vueParentComponent` are written only in development or when `__VUE_PROD_DEVTOOLS__` is on. So the adapter finds each Vue app from the `__vue_app__` property on its mount container, walks the vnode tree in memory, and keeps an index from element to component instance. It still imports nothing from Vue.

A production build also leaves that tree incomplete. After a component re-renders, the new vnodes of children that have no dynamic binding have `el` set to null: Vue patches only the dynamic children, and it copies `el` to the others only in development. A static button with a click listener is such a child, and it is the most usual tracking target. So where a child vnode has no `el`, the adapter maps the child vnodes to the child nodes of the parent element by position, as Vue's SSR hydration does. Three guards keep a wrong match out. The adapter aligns the position again at each sibling vnode that has `el`. It gives up for a parent when the number of child nodes does not agree with the vnodes. It checks that each node agrees with its vnode in type and tag. When the adapter is not sure, it reports null. It never reports the props of a different element.

This narrows one statement in ADR-0001, which says that adapters only read what the framework leaves on DOM elements. That is true for React. The Vue adapter also reads the tree that Vue keeps in memory. The decision in ADR-0001 does not change.

## Considered options

- **Require `__VUE_PROD_DEVTOOLS__`**: rejected. Vue devtools works this way. But the person who installs tracking often cannot change build flags, and without the flag both fields are null in production.
- **Require a plugin (`app.use(...)`)**: rejected. The library is global: it must work with no change to app code, as the React adapter does.
- **Read the DOM markers when they are there, and walk only when they are not**: rejected. Two paths can give different answers, and the difference would show only in production.
- **Look up when the callback runs, not when the event occurs**: rejected. With debounce, the element can be unmounted before the lookup.
- **Keep the props from an earlier walk for vnodes that lose `el`**: rejected. It fails when the first walk occurs after the first re-render, and an app usually re-renders before the first click.
- **Report null target props for elements with no dynamic binding**: rejected. These elements are the main case, so the adapter would not meet its goal.

## Consequences

- The adapter depends on Vue internals: `_vnode` and `__vue_app__` on the container, `component.subTree`, `suspense.activeBranch`, the `_vei` property on elements (a string key up to 3.2, a Symbol from 3.3), and the number of DOM nodes that each type of vnode takes.
- The walk was probed on 3.0.11, 3.2.47, 3.3.13, 3.4.38 and 3.5.46, with render functions only. The missing `el` was tested on 3.5.46 only, with a template compiled for production.
- Tests run against the Vue production build and use compiled templates. A test that builds vnodes with a render function cannot show the missing `el`.
- The supported range is Vue 3.2 or later with the virtual DOM renderer. Vue 2, Vapor mode and custom elements are out of scope. Vapor can use the same index later: Vue devtools does this for its component picker.
- The lookup has a cost. In headless Chrome, on a page with about 20,000 elements, one full build of the index took 14 ms (22 ms with 4x CPU throttling). One lookup with the index took 1.6 ms (2.1 ms) when the owning component had 10,000 children. A full build occurs only when the index does not have the element. These numbers are from a first implementation without the mapping by position, and they are not from a real user device.
- The adapter holds state, so each tracker creates its own.
- The adapter interface did not change for Vue. It stays internal and is not exported, which closes the open item in ADR-0001.
- Update: #8 exports the interface through the core entry's `init(config?, adapter?)`, for adapters that a user writes. The Vue adapter itself stays internal.
- One tracker has one adapter. A page that mixes frameworks is not supported: two trackers on one page report each event twice.
