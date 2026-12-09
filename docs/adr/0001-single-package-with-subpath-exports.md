# Single package with subpath exports

`react-global-tracking` becomes one package named `global-tracking`. The root export is the framework-independent core, and each framework adapter is a subpath: `global-tracking/react` now, `global-tracking/vue` later. We chose this over one package per framework because the adapters import nothing from their framework. They only read what the framework leaves on DOM elements, so there is no dependency to isolate, and one package keeps one version, one build and one release.

## Considered options

- **A scope with three packages** (`@global-tracking/core`, `/react`, `/vue`): rejected. The adapter interface would become a semver contract between packages before a second adapter has tested its shape.
- **Keep `react-global-tracking` and add sibling packages**: rejected for the same reason, and the core would still need a name of its own.
- **A private core bundled into each adapter package**: rejected. The core must be usable on its own.

## Consequences

- The adapter interface is internal and not exported. Expect it to change when the Vue adapter is written; decide then whether to export it.
- Update: the Vue adapter did not change the interface. #8 exports it through the core entry's `init(config?, adapter?)`.
- Update: ADR-0003 keeps the type of the adapter interface and moves the related event types into the core.
- `react` and `react-dom` are optional peer dependencies, so a core-only install does not pull in React.
- The `react-global-tracking` package and repository name are retired.
