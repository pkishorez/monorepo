# @kestack/connect-plugin-todos

The todos Plugin: a short list of to-dos kept on each Computer, with actions for its screen and for agents

## Big picture

The first Plugin, and the one to copy. It is small on purpose: one table,
six actions and a UI, so every part of a Plugin can be seen working end to
end. It is built on [`@kestack/connect-plugin`](../../plugin/README.md) and
laid out as every Plugin is: `plugin.ts`, `actions.ts`, `tables.ts`,
`server.ts`, `ui/`, `assets/` and `tests/`. The words are in
[../../CONTEXT.md](../../CONTEXT.md); why a Plugin is shaped this way is in
[../../docs/adr/](../../docs/adr/), above all 0012 (it keeps its own data)
and 0042 (a Plugin is actions, tables and a UI).

Its server is a plain Layer: it reads every to-do from its `todos` table at
start, keeps the list, and writes each change to the table before the list
shows it, so the table is the truth across a restart and every `watch`
hears each change, from the UI or from an agent.

Its UI is one Kabuki Actor, `Todos`, with `shows: 'one'`: the to-dos of the
Computer the kit's Page gives it. It has no add field: the kit's "+" opens a
Chat whose agent adds to-dos with `add_todo`, and removing one through the
Chat shows a Card (`ui/actor-todos/view/cards.tsx`) with the to-do it would
remove.
`TodosReplica` (`Plugin.replica` over `watch`) keeps each
Computer's to-dos on this device, one Instance per Computer, so a reload
offline still shows them, read-only. Marking and removing are
`Plugin.mutation`s: the change shows at once. One the Computer did not take
says so on its own row, with Try again.

## Usage

### Test it

```sh
pnpm -F @kestack/connect-plugin-todos test
```

- `tests/server.test.ts` runs the server with `Plugin.test`, through the
  client its UI uses and the tools agents call.
- `tests/tables.test.ts` keeps the `todos` table safe to ship against its
  snapshot, and reads a Todo at every version it was stored at.
- `ui/actor-todos/tests/stories.test.ts` plays every Story on three fake
  Computers, each running the real server in memory, one of which can stop
  answering.
- `ui/actor-todos/tests/actor.test.ts` checks that a to-do added on the
  Computer shows, a mark shows at once, a failed removal goes back with Try
  again, and a page opened again offline shows the to-dos it kept
  (`Plugin.layer` over one `MemoryStore`).
- `ui/actor-todos/tests/cards.test.tsx` loads and draws the Cards for
  `remove_todo` and `clear_done`.

### Check it before a Release

```sh
pnpm -F @kestack/connect-plugin-todos check
```

- It type-checks todos, runs its tests, builds `dist/package/`, and checks
  the new `tables.json` against the last build, so a change that would
  break the to-dos kept on a Computer fails here first.
- A Release is a GitHub Release tagged `todos@<version>`, the version in
  `package.json`, with `dist/package/` as `todos-<version>.tgz`.
