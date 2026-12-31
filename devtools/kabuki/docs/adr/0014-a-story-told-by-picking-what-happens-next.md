# A story told by picking what happens next

**Status:** accepted

Replaces what [ADR 0013](./0013-a-button-and-a-card-that-asks-one-question.md) says of the Play tab and of what the card holds, for an app with [Flows](../../../../foundation/kabuki/docs/flows.md). The button and the card stand.

The card listed what may happen now, and a tap did it at once. It could not say what a tap would lead to, two things at once were impossible, and what had been played was gone. A long list of Scenes stood under it.

- **The Flows come first**, in their groups. One opens as a numbered list of its steps, with **Play** under it.
- **Choose first, then play.** **Add step** shows only what may happen next, by the group that uses it, folded when there are many. **New flow** starts with how the app opens. Nothing plays until **Play**, or a tap on a step, which plays from there.
- **While it plays, the list is a timeline to go back and forth in.** Only the step it is at, or that failed, is open and shows its acts. Going to a step opens the app anew and gets there at Instant, so it is always as it would be, and no state is kept or set. A quiet line under a step says what goes on around it, such as "It thinks first, then answers".
- **On a phone it is used with a thumb.** Back, the next step, all steps and putting the card away are each a swipe as well as a button, all through `@kestack/use-gesture`. Its Gesture Zones cover the card alone, so the app keeps its own touches.
- **Groups nest, as Scenarios do.** One Flow, a group, a group of groups or all of them are run with one button, at Instant.
- **An agent has the same two questions**: what is there or may come next, `kabuki_flows`, and play it, `kabuki_play_flow`.
- **DevTools stays above everything.** Its frame is a popover, raised again when the app opens a dialog or a popover of its own.

## Considered Options

- **A view of its own for Flows**: rejected. The card is where the app is in sight.
- **A chart of lanes over time**: rejected. It needs width a card and a phone don't have, and says less than the list.
- **A bar beside the steps for what goes on behind them**: built, and taken out. It drew any fact as if it took time, and nobody could tell what it meant.
- **Removing a step**: built, and taken out. Whoever wants another way begins another flow.
- **Keeping a snapshot of each step to go back to**: rejected. The app, its servers and its Fakes would all have to be put back, and getting there anew takes under a second.
- **Playing on from where the app is**: rejected, as [Kabuki's ADR 0065](../../../../foundation/kabuki/docs/adr/0065-one-flow-to-test-and-to-watch.md) says.

## Consequences

- An app without Flows shows its Scenes and Moves as before, until it moves over.
- Pausing stops the app's clock. Its CSS animations go on.
