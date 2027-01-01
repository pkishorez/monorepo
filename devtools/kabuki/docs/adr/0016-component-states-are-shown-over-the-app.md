# Component states are shown over the app

**Status:** accepted

Adds to [ADR 0015](./0015-the-overlay-is-the-flows.md), which stands for Flows.

A Flow shows what a person does, and passes through a component's states too fast to
judge one. To check how a bar looks as it writes down what was said, and how it got
there, a person had to play a Flow at half speed and look at the right moment.

- **States is a tab beside Flows**, only in an app that has them.
- **A state is data of one Actor**: its Model, State, Props and Children. They were first reached
  by the Steps of Flows, so that each was one the app really gets into. But then the app
  opened anew between two, much had to happen out of sight, and a title and a dimmed
  app had to say so. Now the app opens once, and only that Actor changes. Each value is
  checked by the Actor's own Schema.
- **They play by themselves**, each for two seconds, over and over. Picking one stays in it.
- **No title, no dimming.** Only the component moves, so the eye is there already.
- **A strip over the app has their names.** ADR 0015 dropped a strip for Flows, as it hid
  what was to be watched. Here the states must be in reach to go back and forth between
  two. The strip lies just above the button and moves with it, never by itself.
- **The component can be used.** Its Actors answer a tap, and no Worker or Command runs.

## Consequences

- A state can be listed that the app never gets into. Flows still show what really happens.
- What a View keeps to itself can't be a state, so what has a name as one is the Actor's.
- The strip may cover part of the component. The person drags the button, and the strip with
  it, or presses the button to hide it.
