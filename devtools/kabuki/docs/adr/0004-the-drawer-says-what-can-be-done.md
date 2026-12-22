# The drawer says what can be done

**Status:** replaced by [ADR 0006](./0006-an-overlay-with-the-inspector.md)

Replaces [ADR 0003](./0003-the-inspector-is-one-board.md), and what
[ADR 0002](./0002-a-step-shows-what-its-message-did.md) says of the panel; what
it says of the calls and the MCP tools stands.

The Inspector showed everything: a Board of cards, every value, a Timeline,
World and Stories. It was too much to read on a desktop and no use on a phone.
What people did with it was press things: move an Actor, change a Fake, play a
Story. So it is gone, and a drawer with an Outline, the Fake world and Remote
is in its place. What it shows is in [inspector.md](../inspector.md).

- **The tree and the next actions, nothing else.** Values, Workers and Changes
  are read by agents over MCP, which is where they were used.
- **An Actor is shown on the page, not drawn again.** Kabuki's renderer says
  where each Instance is, so a box goes around the real thing.
- **No Time Travel in the panel.** `preview` and `fork` leave the calls, and
  `kabuki_travel` and `kabuki_fork` leave the MCP tools. The Recorder still
  seeks and forks, for the docs site, which explains it.
- **The calls the drawer needs are streams of their own**: `outline`,
  `actions`, `mark` and `link`, beside `startOver`.
- **One panel in both places.** DevTools draws the same Actor for an app open
  in another tab, at `/tabs/<name>`.

- **The tree stays a tree.** A row opens and closes; what an Actor can do is
  behind its count, in a drawer over the tree, so a phone is never shared
  between the two.

## Considered options

- **The picked Actor's actions at the foot of the tree.** Built, then dropped:
  on a phone the two left each other too little room.

- **The Board behind a "more" button.** Rejected: two ways to look at one app,
  and the larger one to keep working for few uses.
- **Picking an Actor by pointing at the page.** Rejected: it takes taps from
  the app, and most Actors are the same size as their parent.

## Consequences

- `./dock`, `./mini`, `./viewers/*` and `./inspector/sources.css` are gone,
  with the code editor and diff libraries they brought.
- A Message reads well in the drawer only with a `title`.
