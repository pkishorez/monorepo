# One name, one live Session, taken over and not renamed

**Status:** accepted

A page names its Kabuki Session: the page's `?kabuki-session`, else the name
`connect` is given, else the one the tab used before, else a readable one.
DevTools used to answer a taken name with another, `diary-2`, and to forget a
Session a minute after its socket closed. Two tabs with one name then showed
as two Sessions, a reload made a new one, and an agent asking for `diary`
reached whichever had the name first.

Now a name is one live Session, and DevTools never renames:

- **A page that dials with a name already Connected waits its turn.** DevTools
  pings the page that holds it. If it does not answer within a second, as
  after a reload or a killed process, the newcomer takes the name at once.
  If it answers, the newcomer is told `Taken` and does not connect.
- **Taking over is asked for, never automatic.** A page told `Taken` waits
  until someone asks it to take over or to use another name. Taking over
  dials again with `take-over=1`; DevTools gives the name to the newcomer and
  tells the old page `TakenOver`. That page stops dialing until it is asked
  to take the name back, so two tabs never steal it from each other.
- **A lost line is Reconnecting, for 30 seconds.** DevTools pings each page
  every 5 seconds; two pings missed, or the socket closed, and the Session is
  Reconnecting. A page that dials back with the name within 30 seconds is the
  same Session again. After that it is Gone, and leaves the list.
- **A call waits for a Session that is Reconnecting**, for up to 10 seconds,
  rather than failing. A stream through DevTools follows the Session across
  its lines. A Session that is Gone answers `KabukiSessionNotFound`, as a name
  never seen does, so a viewer shows it as Gone and comes back when the name
  does.
- **One Actor owns the Sessions.** `Sessions` holds one `Session` Child per
  name, in Connected or Reconnecting, with a Worker for the beats and one for
  the 30 seconds. The routes, the list and the MCP tools ask it through its
  Operations, through the `KabukiSessions` service. Nothing else keeps state.

The page's link says which of these it is: `Off`, `Looking`, `Connected`,
`Taken` or `TakenOver`. `takeOver` and `rename` are calls of the Kabuki
Session, so the Inspector asks for them as it asks for anything else.

## Limits

- A page that answers a ping late, as one whose main thread is stuck for
  over a second, loses its name to a page that dials then. It is told
  `TakenOver`, and stops until asked.
- A page built before this answers `ping` with an unknown-call defect. A
  defect is an answer, so such a page is kept. It does not know `refused`:
  told `Taken`, it dials again and again, every half second at first.
- A Session renamed by its page is Reconnecting under its old name for 30
  seconds, as any lost line is.
- The Sessions live in the DevTools Server's memory. When it restarts every
  page dials again, and takes its name back, since no one holds it.

## Considered options

- **Rename on a clash, as before.** Rejected: the name in a URL, a
  bookmark or an agent's prompt stopped meaning one tab.
- **The newest page always wins.** Rejected: two tabs open on one name take
  it from each other on every reconnect.
- **Keep a lost Session forever.** Rejected: the list fills with tabs long
  closed. 30 seconds covers a reload and a restart of the dev server.
