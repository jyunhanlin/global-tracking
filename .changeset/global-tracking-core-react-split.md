---
"global-tracking": minor
---

Rename the package from `react-global-tracking` to `global-tracking`, with two entries: `global-tracking` (framework-independent core) and `global-tracking/react` (core + React adapter).

**Breaking changes**

- The package name is now `global-tracking`. The `react-global-tracking` package is retired.
- To keep the React behavior, import from `global-tracking/react`. The root entry `global-tracking` has no adapter: an element is interactive by tag or ARIA role only, and `componentName` / `targetProps` are always `null`.
- `TrackEvent.fiber` and the `FiberInfo` type are removed. Use `TrackEvent.componentName` (was `fiber.componentName`) and `TrackEvent.targetProps` (was `fiber.props`).
- `targetProps` holds the props of `targetElement` itself only. It is `null` when `targetElement` has no React fiber of its own. Before, the tracker could return an ancestor's props (for example an `<a>` from `dangerouslySetInnerHTML` inside a React `<div>` returned the `<div>`'s props).
- The debug log prefix is now `[global-tracking]`.
- `react` and `react-dom` are now optional peer dependencies.
