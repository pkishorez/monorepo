# A small player over the app

**Status:** accepted

Adds to [ADR 0015](./0015-the-overlay-is-the-flows.md) and
[ADR 0016](./0016-component-states-are-shown-over-the-app.md).

While a flow played, a title over the dimmed app named each step before it. It hid what was to
be watched, again and again, and it was jarring. Going back a step took the whole card. Component
states had a strip of their own, a second thing to learn.

- **The card has a small form**, shown the moment something plays. It is a form of the card, not
  another screen: one button goes from one to the other, and nothing that plays notices.
- **Nothing is laid over the app.** One line names the step, and it is there all the time.
- **The end of a step is seen**: its ring becomes a tick before the next step slides in.
- **The list of steps stays open** until it is closed, so one can jump around while it plays.
- **Flows and component states share it.**
- **DevTools is the opposite colour of the app**, so that what is the app's and what is not is
  seen at once, in any app. It sets the other theme on its own element.

## Consequences

- The app is seen as it opens afresh, and as it gets at once to the step one goes back to.
- The player covers a part of the app. The person drags the button, and the player with it, or
  presses the button to hide it.
- A video of a flow has no words in it: it shows the app and the cursor alone.
