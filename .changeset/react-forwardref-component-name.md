---
'global-tracking': patch
---

The React adapter now reports the name of a `forwardRef` component as the component name. Before, it skipped the component and reported the name of the next named component that contains it. A `displayName` set on the `forwardRef` object takes priority over the name of the render function.

An anonymous component (for example `forwardRef((props, ref) => ...)` or an anonymous function component) no longer gives an empty component name. The adapter skips it and reports the nearest named component that contains it.
