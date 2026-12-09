# The core owns related event types

A click also counts as handled by an element that has only a mouse-down, mouse-up, pointer-down or pointer-up handler. The React adapter had this rule, the Vue adapter had a copy, and an adapter that a user writes had to write it a third time. It is a rule of the library, so the core owns the table of related event types. For a click, the core asks the adapter's `hasEventHandler` about `click` and then about each related event type, and it stops at the first `true`. The type of `Adapter` does not change: three optional methods, and `hasEventHandler` takes one event type.

The same review asked if the core must ask one question in place of two for the component name and the target props, because the Vue adapter keeps the result of one lookup for the second call. The two methods stay. Only one adapter needs one lookup for both answers, and it solves that in a few lines. The documentation of `Adapter` states that the core makes both calls with the same element in the same task.

## Considered options

- **Give `hasEventHandler` a list of event types**: rejected. The core would ask once, but each adapter written for 0.6.0 would stop compiling, and each adapter would loop over the list itself. With one event type for each call, an adapter answers the smallest question.
- **Leave the rule in each adapter and document it**: rejected. Two adapters could give different target elements for the same markup, and nothing would show the difference.
- **One method that returns the component name and the target props**: not now. It changes the public type for the need of one adapter. Look at this again when a second adapter needs one lookup for both answers.

## Consequences

- For a click on an element with no interactive tag or role, the core calls `hasEventHandler` up to five times for each element, and it looks at up to 11 elements: at most 55 calls, where it was 11. In the React and Vue adapters each call reads a property. The cost was not measured.
- An adapter answers for the event type that the core asks about, and for that one only. An adapter written for 0.6.0 that adds the related event types itself still works; it does the work twice.
- An adapter written for 0.6.0 that answers for the exact event type makes more elements interactive after this change: those with only a handler for a related event type. The change ships as a minor version with a changeset note, as #8 decided for changes to `Adapter` while the package is 0.x.
- An adapter cannot change which event types are related. To make more elements interactive, it returns `true` for them.
- Only `click` has related event types. `touchstart` and `touchend` have none; to add some is a separate decision.
- The Vue adapter keeps its memo of the last lookup.
