# Component states are shown over the app

**Status:** accepted, in part replaced by [ADR 0017](./0017-one-title-before-every-step.md)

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
  what was to be watched. Here only one component is watched, and the states must
  be in reach to go back and forth between two. The strip lies just above the button and moves
  with it. It never moves by itself: one that went to the side with more room jumped as the
  component changed.
- **A title is between two states that don't follow from each other.** The app opens anew there,
  and seen without one it looked like a broken transition. What only leads up to the state is
  done under the title, so that what plays after it is the change itself.
- **The button hides the strip and the dimming**, and brings them back. The app stays in that
  state, to be seen plain and used.

## Consequences

- The strip may cover part of the component. The person drags the button, and the strip with
  it, or presses the button to hide it.
- While time stands still the app's own animations still run: they are the browser's.
