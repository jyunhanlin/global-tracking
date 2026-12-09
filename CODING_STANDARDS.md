# Coding standards

Read during review. `pnpm check` covers lint, format and types; the rules here need judgement.

## Tests

### Adapter behaviour is tested at the public entry

Every adapter behaviour has a test that goes `init()` → DOM event → track event and runs the real framework: `react-dom` for React, the production build with compiled templates for Vue (ADR-0002).

A hand-made fiber or vnode has the shape its author expects, so a test built on one cannot show that the real shape is different. That is how the `forwardRef` component name bug (#6) and the missing `el` after a Vue re-render stayed hidden.

One exception: a test can use a hand-made fiber for a property name that the installed React cannot produce, such as `__reactInternalInstance$` from React 16 and 17, or the key of a second copy of React. The test still goes through `init()`. A comment says what it does not prove.
