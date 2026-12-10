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

Its UI is one Kabuki Actor, `Todos`. It lists every Computer that runs
todos in a sidebar and shows the to-dos of the one picked, which is where a
new to-do goes. It follows `watch` on every Computer with `.everywhere`, so
a Computer that goes away keeps its last list on this device, read-only,
and writes go to the picked Computer with `.on(computer)`.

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
  Computers, each running the real server in memory.

### Add a Version

A Computer runs only a Version in the Version Log, so a change to anything
the build bundles needs a new Version in the same PR.

```sh
pnpm -F connect-dev version:plugin todos "What changed, in one line"
pnpm -F connect-dev check:plugins
```

- `version:plugin` builds `dist/package/` and appends a Version to
  `versions.json`: the sha256 of its `plugin.json`, the line, its Minimum
  CLI, and what the build says todos is about.
- `check:plugins`, run by lint, builds every Plugin twice and fails when
  the two differ, or when the build is not the latest in its Version Log.
