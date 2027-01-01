# The Overlay is the Flows

**Status:** accepted

Replaces what [ADR 0006](./0006-an-overlay-with-the-inspector.md) and
[ADR 0013](./0013-a-button-and-a-card-that-asks-one-question.md) say of the whole
Inspector, its tabs and the Overlay over a real app. The button and the card stand.

The Overlay had two sizes, four tabs, a header about the line to DevTools and a list of
every Flow. A person opens it for one thing: to check what an agent just built, by
watching it. Everything else was read by agents, which have the `kabuki_*` tools.

- **The button opens the Flows, and nothing else.** Actors, Fakes and the Console stay
  in the calls and the MCP tools.
- **The flagged Flows are on top**, apart from the rest, each to tick off. An agent
  knows which ones its work touched, so a person never looks for them.
- **Two screens, the list and one Flow.** A tap opens a Flow with its steps; ▶ plays it.
  Back is the list, where it was.
- **The card closes the moment something plays**, so the whole app is in sight, and only the
  button stays. It opens again at the same Flow. A small strip over the app was tried: it
  hid part of what was to be watched, and was a third screen to learn.
- **The card has one size**, and a Flow that goes on changes no row's height, so nothing
  under a finger ever moves.
- **Watching is what is made quick.** Changed plays through by itself, and a Flow that was
  watched and passed is ticked off. Checking all at once is for agents, with `flows_test`.
- **A Flow says what it starts with**, since a person can't see who is signed in before
  it has opened.
- **The app is dimmed while the card is open.**
- **A real app has no button.** Without fakes there are no Flows to show.
- **`KabukiPanel` keeps Actors and the Console**, for the docs, whose demos teach what is
  inside a Kabuki app.

## Consequences

- A page whose name another page holds says so nowhere on the screen. It runs on, and an
  agent does not see it until the other one is closed.
- What is flagged comes from a file beside the page, `flows.json`, so the page needs no
  DevTools to answer, and the same page works on a phone.
- Ticks are kept on each device. The same Flows checked on a phone are still open on a Mac.
