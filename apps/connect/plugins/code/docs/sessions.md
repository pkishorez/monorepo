# Sessions

How the server runs a Session (Code's Session Operations in
`src/server/actor-code/`, each turn run by a Session child of its Harness,
on the drivers in `src/server/services/harnesses/`), and how the Plugin UI
shows it.
The words are in [../../../CONTEXT.md](../../../CONTEXT.md); the decisions in
`.claude/specs/code-plugin.md`, "Sessions".

## Harnesses

No harness is enabled at first. Each is a Harness child of Code, checked
when the server opens and again on `CheckHarnesses`: not on the `PATH` is Missing, with an install hint;
found but not signed in (Claude's `about`, Codex's `account`) is SignedOut,
with the command to sign in; Antigravity has no cheap sign-in check, so
found is Ready and its Test tells. Only a Ready harness may be enabled, kept
in the Instance's data. Only a Ready Harness runs Sessions: a turn whose
harness is found not Ready ends `failed`, with why kept in its transcript. `TestHarness` sends one line in a throwaway folder
in plan mode and answers the reply, or fails with why. Each harness's
permission levels (Ask, Auto and Full access) map to its own settings in
`src/contract/permissions.ts`; a level a harness cannot do is left out for
it.

## Turns

- `StartSession` puts the Session in its Where (see [where.md](where.md)),
  saves its attachments, stores it `running`, and waits until the harness
  says its native id. If the harness cannot start, the Session, its records
  and its attachments are removed and the Where undone; a Where refused
  saves nothing.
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

- The store keeps every record a harness gives as it came, JSON text in one
  row per record, ordered by a ULID id, beside the records Code writes
  itself (a turn's prompt, errors, Asides, a turn cut off), all in the
  Instance's SQLite through `Plugin.table`.
- `Messages` pages a Session, and a Fork through the Sessions it was forked
  from, from its end upward: it reads records newest first, projects each
  run of one writer's records with that writer's projector, and stops once
  it has a page of Messages; `older` is where the next page starts.
- `Messages` answers a page from the end and, for the first page, `newest`:
  the id of the Session's newest record. `LiveMessages` follows from there
  and says `newest` with each batch, so a reader that comes back follows on
  from where it was, even when streamed chunks were joined into one Message.
  It reads the Session's native id again for each batch, so a new Fork's
  own thread is never drawn as a sub-agent once the harness names it.
- `Sessions` answers in the std-toolkit replica format, as bot's `Chats`
  does, but a replica with no cursor yet gets only the active Sessions;
  after that it gets every change, so it learns when one is settled or
  brought back. Settled Sessions come only on request, `SettledSessions`,
  latest first.
- Output and file contents past 4000 characters are cut. `WholeMessage`
  projects the one record again, whole, through the Fork chain.

## In the Plugin UI

- `src/ui/` is in the levels of its tree: this browser's view settings
  (Group by, a local Collection of the `code-device` replica); every code
  Instance's replica of Sessions and Projects (`code`), joined; the session
  list in the App's nested panel, with its Settled tab read on request; and
  the pages under it: a Session, a Project and the settings, each Computer
  with its harness cards.
- The Project page starts a Session: the Where line, the prompt with the
  harness's skills and attached files, and the model picker (harness, model,
  effort and permission, kept per Project in `code-device`, else the last
  choice); a Computer with no harness enabled shows its harness cards first.
  Send shows the start's steps, then opens the Session.
- The Session page opens at the end of its transcript from the page `Tails`
  keeps, pages upward through `Messages`, and follows `LiveMessages` from the
  newest record it has. Messages are drawn as items: a prompt, a reply in
  Markdown, a run of reasoning and tool calls folded into one line (each
  call drawn by its kind, a sub-agent opening its own work in a dialog,
  images in the Gallery), an Aside card, a turn's end with Fork. A cut
  output is read whole with `WholeMessage` when its step opens. Under it,
  the prompt steers a turn that runs; Stop, the model for the next turn (the
  harness stays), Ask aside and the context ring sit beside it, and an open
  question or approval takes its place until answered.
- The Project picker opens a folder with the folder browser. A row coming
  into view fetches its Session's last page ahead into `Tails`, a capability
  of the root that keeps the latest page of the last ten Sessions opened and
  of ten more fetched ahead.

## Fake mode

`fakeServerWith({ long: n })` seeds a Project and a Session of `n` turns
of Claude records (every kind of tool, sub-agents, a screenshot, a failed
turn, Asides), once. The fake Claude streams a reply, word by word, for the
prompt `stream`; `question` and `permission` ask.
