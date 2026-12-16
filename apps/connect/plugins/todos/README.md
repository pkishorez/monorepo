# @kestack/connect-plugin-todos

The todos Plugin: a short list of to-dos kept on each Computer, with actions for its screen and for agents

## Big picture

The first Plugin, and the one to copy. It is small on purpose: one table,
six actions and a UI, so every part of a Plugin can be seen working end to
end. It depends on Connect only through
[`@kestack/connect-plugin`](../../kit/plugin/README.md), and is laid out as
every Plugin is:

```
src/
├── plugin.ts    Plugin.define
├── actions.ts   the six actions, shared by the server and the UI
├── tables.ts    the frozen `todos` table
├── assets/      icon.svg
├── tests/       the definition, and the table against its snapshot
├── server/      a Kabuki server app behind thin handlers
│   ├── index.ts         Plugin.server: each handler asks the Todos Actor
│   ├── actor-todos/     the to-dos and the one writer of their table
│   └── services/shelf/  reads and writes the table: contract/, real/, fake/
└── ui/          a Kabuki app in the Hub's frame
    ├── index.tsx        Plugin.ui
    └── actor-todos/     the to-dos of one Computer, kept on this device
```

The words are in [../../CONTEXT.md](../../CONTEXT.md); why a Plugin is
shaped this way is in [../../docs/adr/](../../docs/adr/), above all 0012 (it
keeps its own data), 0042 (a Plugin is actions, tables and a UI) and 0067
(it runs only in the Hub's frame).

Its server runs one Kabuki Actor, `Todos`. It is `Recovering` until the
Shelf has read every to-do from the `todos` table, then `Open`; each change
is written to the table before an Operation answers or `watch` shows it, so
the table is the truth across a restart and every `watch` hears each
change, from the UI or from an agent. A failed read or write makes it
`Broken`, and it reads its rows again after a wait that grows with each
failure. Each handler only calls one of its Operations, bounded in time.

Its UI is one Kabuki Actor, `Todos`, with `shows: 'one'`: the to-dos of the
Computer the kit's Page gives it. It reaches its Computers only through the
kit, which asks the Hub; it fetches nothing and keeps nothing itself. It has
no add field: the kit's "+" opens a Chat whose agent adds to-dos with
`add_todo`, and removing one through the Chat shows a Card
(`ui/actor-todos/view/cards.tsx`) with the to-do it would remove.
`TodoRows` (`Plugin.collection` over `watch`, in `ui/replica/`) keeps each
Computer's to-dos on this device, so a reload offline still shows them,
read-only. Marking and removing are the Mutations `SetDone` and
`RemoveTodo`: the change shows at once. One the Computer did not take says so
on its own row, with Try again.

## Usage

### Try it on fakes

```sh
pnpm -F @kestack/connect-plugin-todos dev   # http://localhost:5191, with Kabuki DevTools
```

- `src/fake.ts` is the FakeWorld: fake Connect with three Computers, each
  running the real server in memory, and its Stories.
- `TodosWritten` adds to-dos on one Computer, as another device or an agent
  would; the rest are Connect's own Controls.
- With DevTools running, `devtools kabuki http://localhost:5191 --shots`
  takes a picture of every Story.

### Test it

```sh
pnpm -F @kestack/connect-plugin-todos test
```

- `tests/plugin.test.ts` checks the definition: its MCP tools and its one
  table.
- `tests/tables.test.ts` keeps the `todos` table safe to ship against its
  snapshot, and reads a Todo at every version it was stored at.
- `server/tests/server.test.ts` runs the server with `Plugin.test`, through
  the client its UI uses and the tools agents call.
- `server/actor-todos/tests/` checks the server Actor over a Shelf in
  memory, and plays its Stories over the Shelf's fake: a full disk, a slow
  read.
- `ui/actor-todos/tests/stories.test.ts` plays every Story on the
  FakeWorld in `src/fake.ts`: empty, with to-dos, away, not working, and a
  Computer that needs an update.
- `ui/actor-todos/tests/actor.test.ts` checks that a to-do added on the
  Computer shows, a mark shows at once, a failed removal goes back with Try
  again, and a page opened again offline shows the to-dos it kept
  (`Plugin.layer` over one `ReplicaMemory`).
- `ui/actor-todos/tests/cards.test.tsx` loads and draws the Cards for
  `remove_todo` and `clear_done`, and `view.test.tsx` draws the page.

### Check it before a Release

```sh
pnpm -F @kestack/connect-plugin-todos check
```

- It type-checks todos, runs its tests, builds `dist/package/`, and checks
  the new `tables.json` against the last build, so a change that would
  break the to-dos kept on a Computer fails here first.
- A Release is a GitHub Release tagged `todos@<version>`, the version in
  `package.json`, with `dist/package/` as `todos-<version>.tgz`.
