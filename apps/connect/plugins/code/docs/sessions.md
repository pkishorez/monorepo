# Sessions

How the server runs a Session (`src/serve/sessions/`). The words are in
[../../../CONTEXT.md](../../../CONTEXT.md); the decisions in
`.claude/specs/code-plugin.md`, "Sessions".

## Turns

- `StartSession` puts the Session in its Where (see [where.md](where.md)),
  stores it `running`, and waits until the harness says its native id. If
  the harness cannot start, the Session is removed and the Where undone.
- `Send` while nothing runs starts a turn: Code stores the prompt as its own
  record and answers its id. While a turn runs it steers that turn and
  answers `null`; the harness echoes the steer where it took it (projected
  as a steered prompt). A steer the harness ran as its own Run is stored as
  Code's own prompt, so it still shows.
- `Stop` cancels the turn. A `Send` while it is stopping waits. When the turn
  ends, every steer the harness never took and every waiting send become the
  next turn, joined into one prompt.
- Every element a harness stream gives is kept as a Raw Record once, in the
  order it came, even when two readers (the turn and a steer) read the same
  Run. A turn ends when all its readers end; its last `Ended` sets the state:
  `idle`, `cancelled` or `failed`.
- `Send` with `settings` changes the model, effort and permission level;
  Claude's live process gets them at once, Codex and Antigravity take them
  with each turn. `Send` brings a Settled Session back.

## Questions

While a turn runs, Code watches the harness's live requests. `Questions`
streams the ids of the open ones and the Session's `needsYou` follows them.
`Answer` finds the request by the id its question part names, turns the
`Reply` into the harness's answer with the projector, and responds.

## Forks and Asides

- A fork point is a harness `Ended` record with a native point (`at`).
  `Fork` stores a new idle Session with `forkedFrom { session, record }` and
  nothing else; its first `Send` forks the harness there. `Messages` reads a
  Fork's own records, then its original's up to the fork point, and so on up
  the chain; record ids are ULIDs, so one cursor pages the whole chain.
- `Aside` forks the harness at the Session's end into a throwaway, read-only
  session with no tools, kept by neither harness, and stores the question
  and the answer (or why there is none) as Code's own `aside` record. It
  never touches the Session's native id. Antigravity cannot fork, so it has
  neither.

## Titles, attachments, the sweep

- A new Session is titled with the first line of its prompt, then with a
  title of at most six words its own harness writes in a one-shot run. A
  branch Code named `code/<session>` is renamed from that title.
- Attachments are saved under `<PLUGIN_DATA>/attachments/<session>/`. PNG,
  JPEG, GIF and WebP images go to the harness as it takes them (Claude and
  Antigravity inline, Codex by path) and are kept in the prompt record; any
  other file is named by its path in the prompt.
- When the server starts, a Session still `running` was cut off: its last
  turn gets Code's `interrupted` record (projected as a failed end), the
  Session becomes `interrupted`, and it is resumed once with a prompt that
  says so, unless its last prompt was itself such a resume or the harness is
  no longer enabled.

## Reading a Session

- `Messages` answers a page from the end and, for the first page, `newest`:
  the id of the Session's newest record. `LiveMessages` follows from there
  and says `newest` with each batch, so a reader that comes back follows on
  from where it was, even when streamed chunks were joined into one Message.
- Output and file contents past 4000 characters are cut. `WholeMessage`
  projects the one record again, whole, through the Fork chain.

## Fake mode

`fakeServerWith({ long: n })` seeds a Project and a Session of `n` turns
of Claude records (every kind of tool, sub-agents, a screenshot, a failed
turn, Asides), once. The fake Claude streams a reply, word by word, for the
prompt `stream`; `question` and `permission` ask.
