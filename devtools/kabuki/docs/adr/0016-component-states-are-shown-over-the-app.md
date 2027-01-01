# Component states are shown over the app

**Status:** accepted

Adds to [ADR 0015](./0015-the-overlay-is-the-flows.md), which stands for Flows.

A Flow shows what a person does, and passes through a component's states too fast to
judge one. To check how a bar looks as it writes down what was said, and how it got
there, a person had to play a Flow at half speed and look at the right moment.

- **States is a tab beside Flows**, only in an app that has them. They are made of the same
  Steps, so nothing is drawn from made-up props, and a state is one the app gets into.
- **Picking a state goes there at once and stands still.** Next and Replay play the change
  as it really is, since that is what is judged.
- **The component is lit and the rest dimmed**, as one looks at one thing.
- **A strip over the app has the states.** ADR 0015 dropped a strip for Flows, as it hid
  what was to be watched. Here only one component is watched, so the strip goes where
  there is room beside it, and the states must be in reach to go back and forth between two.
- **The button hides the strip and the dimming**, and brings them back. The app stays in that
  state, to be seen plain and used.

## Consequences

- A component as tall as the screen is partly under the strip. It goes to the side with more
  room, and the button hides it.
- While time stands still the app's own animations still run: they are the browser's.
