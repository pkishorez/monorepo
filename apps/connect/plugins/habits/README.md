# @kestack/connect-plugin-habits

The habits Local Plugin: daily habits kept on one Computer, ticked off from any device, with streaks

## Big picture

Habits shows what a Local Plugin is when its data has more than one kind
of row. Each habit is a name, and each day it was done is a check of its
own, both in one std-toolkit table. Its server never decides what day it
is. The page, or the agent calling its MCP tools, sends each day as a
`YYYY-MM-DD` string in the user's own timezone. Streaks are worked out from
those strings in `src/habits/days.ts`, with no IO and all date math in UTC,
so a change of the clocks never adds or loses a day.

It is laid out like the notes Plugin in `../notes`, which it was
copied from. `src/plugin.ts` is the Contract: `HabitsApi` for its page and
`HabitsTools` for agents. `src/server.ts` is the Plugin Server.
`src/habits/` holds the table and the logic. `src/ui/` is the page,
`src/ui/page.tsx` its `PluginUi.define`, which reaches the App only through
`PluginUi.hooks(HabitsPlugin)`. What a Local Plugin, its Computer registry, a Sandbox and the Sandbox API
are is in [../../CONTEXT.md](../../CONTEXT.md); why it is shaped this way is
[ADR 0033](../../docs/adr/0033-a-plugin-ships-as-a-package-from-one-of-two-registries.md)
and [ADR 0032](../../docs/adr/0032-a-custom-plugin-runs-in-a-sandbox.md).

Every change goes out on `Watch` as the whole list: every habit with the
days it was done, oldest habit first. Every open page redraws from that
list. A tick shows on the page as soon as it is pressed, and turns back
with an error toast if the call fails. When ticking today makes a streak a
multiple of seven, the App shows a toast such as "7 days in a row".

## Usage

### Build it and put it on a Computer

```sh
pnpm -F @kestack/connect-plugin-habits build
pnpm -F connect-dev plugin:add habits
```

- `build` runs `connect-plugin build`, which writes its Package to
  `dist/package/`: `server.mjs` (the Plugin Server and everything it
  imports), `ui.mjs` and `ui.css` (the page, for the App to draw itself),
  `ui.html` (the whole page, with its script and styles inline) and
  `plugin.json`. `plugin:add` adds it to a Computer's own registry.
- `ke-connect` runs it as `habits/default` within a few seconds. The App
  lists it in the rail on that Computer and draws `/` (every habit) and
  `/h/<id>` (one habit) in its Sandbox, or in its own page once trusted.
- In fake mode the App runs it in the tab from `./server`, with no build
  of the server needed. Its Sandbox page still comes from
  `dist/package/ui.html`; trusted, its page comes from `./ui`.

### Call it from an agent

```ts
// list_habits: every habit, with its streak and the days done in the 30 days ending `today`
{ "today": "2026-12-03" }
// → { "habits": [{ "id": "…", "name": "Read 20 pages", "streak": 6, "days": ["2026-11-27", …] }] }

// mark_habit: idempotent; marking a day as it already is changes nothing
{ "id": "…", "day": "2026-12-03", "done": true }

// add_habit and remove_habit
{ "name": "Read 20 pages" }
{ "id": "…" }
```

- The agent always gives the day. `list_habits` takes `today` for the same
  reason: the server has no timezone to work it out in.
- `Day` refuses anything that is not a real date (`2026-02-29` fails),
  and `Name` trims a name, then takes 1 to 80 characters.
- `remove_habit` deletes the habit, then every day it was done.

### Test it

```sh
pnpm -F @kestack/connect-plugin-habits test
```

- `src/tests/server.test.ts` runs the Plugin Server with `inTab` over a
  `Memory` table and calls `HabitsApi` over RPC. It covers adding,
  renaming, marking, unmarking, a Mark that changes nothing and tells no
  one, Remove taking the habit's days with it, `HabitNotFound`, refused
  days and names, and `Watch` sending the list after each change.
- `src/tests/days.test.ts` covers the day logic: real dates, month, year
  and leap-day ends, changes of the clocks in several time zones, the last
  N days, whole weeks for the 12-week grid, and current and longest
  streaks.
