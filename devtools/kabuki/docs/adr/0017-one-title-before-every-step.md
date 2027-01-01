# One title before every step

**Status:** accepted

Adds to [ADR 0015](./0015-the-overlay-is-the-flows.md). Component states have no title: see
[ADR 0016](./0016-component-states-are-shown-over-the-app.md).

A flow being watched had three texts: a title while the app opened, **Preparing** with its seconds by
the button, and the name of the step at the top while it played. The eye had to be at the
top and at the action at once. A title came only where the app opened afresh, so some steps ran into each
other and looked like a jump. A state picked by hand was shown, and not played.

- **Words and action never at once.** A title says what comes next, then goes, then only the
  app moves.
- **The same before every step**, whether the app opens afresh or goes on. What sets it
  up happens under the title.

## Consequences

- Watching takes about 1.5 seconds more for each step.
- The app's time goes on under the title, so an answer that streams is further along after it.
