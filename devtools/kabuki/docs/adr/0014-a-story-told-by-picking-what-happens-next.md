# A story told by picking what happens next

**Status:** accepted

Replaces what [ADR 0013](./0013-a-button-and-a-card-that-asks-one-question.md) says of the Play tab and of what the card holds, for an app with [Flows](../../../../foundation/kabuki/docs/flows.md). The button and the card stand.

The card listed what may happen now, and a tap did it at once. It could not say what a tap would lead to, two things at once were impossible, and what had been played was gone. A long list of Scenes stood under it.

- **Choose first, then play.** The story starts with how the app opens. Under it is only what may happen next. A tap adds it, and the list changes. Nothing plays until **Play**, which opens the app anew.
- **The story is the timeline.** Its Steps are a column, each marked as it plays, with how long it took. A bar beside them shows what goes on behind them, such as Claude writing while someone reads another chat. A Step unfolds to its acts.
- **Ready Flows are stories somebody already told.** One opens as the same column, so it can be read, cut back and gone on from.
- **Groups nest, as Scenarios do.** One Flow, a group, a group of groups or all of them are checked with one button, at Instant.
- **An agent has the same two questions**: what is there or may come next, `kabuki_flows`, and play it, `kabuki_play_flow`.
- **DevTools stays above everything.** Its frame is a popover, raised again when the app opens a dialog or a popover of its own.

## Considered Options

- **A view of its own for Flows**: rejected. The card is where the app is in sight.
- **A chart of lanes over time**: rejected. It needs width a card and a phone don't have, and says less than the column.
- **Playing on from where the app is**: rejected, as [Kabuki's ADR 0065](../../../../foundation/kabuki/docs/adr/0065-one-flow-to-test-and-to-watch.md) says.

## Consequences

- An app without Flows shows its Scenes and Moves as before, until it moves over.
- Pausing stops the app's clock. Its CSS animations go on.
