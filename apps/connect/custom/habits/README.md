# @kestack/connect-custom-habits

A Custom Plugin: daily habits kept on one Computer, ticked off from any device, with streaks, drawn in a sandboxed page

## Big picture

Habits shows what a Custom Plugin is when its data has more than one kind
of row. Each habit is a name, and each day it was done is a check of its
own, both in one std-toolkit table. Its server never decides what day it
is. The page, or the agent calling its MCP tools, sends each day as a
`YYYY-MM-DD` string in the user's own timezone. Streaks are worked out from
those strings in `src/habits/days.ts`, with no IO and all date math in UTC,
so a change of the clocks never adds or loses a day.

It is laid out like the notes Custom Plugin in `../notes`, which it was
copied from. `src/plugin.ts` is the Contract: `HabitsApi` for its page and
`HabitsTools` for agents. `src/server.ts` is the Plugin Server.
`src/habits/` holds the table and the logic. `src/ui/` is the page, which
reaches the App only through `makeSandbox` from
`@kestack/connect/plugin/sandbox/react`. What a Custom Plugin and its
Sandbox are is in [../../CONTEXT.md](../../CONTEXT.md), and why it runs in
one is in
[ADR 0032](../../docs/adr/0032-a-custom-plugin-runs-in-a-sandbox.md).

Every change goes out on `Watch` as the whole list: every habit with the
days it was done, oldest habit first. Every open page redraws from that
list. A tick shows on the page as soon as it is pressed, and turns back
with an error toast if the call fails. When ticking today makes a streak a
multiple of seven, the App shows a toast such as "7 days in a row".

## Usage

### Build it and put it on a Computer

```sh
pnpm -F @kestack/connect-custom-habits build
mkdir -p "<computer folder>/custom/habits"
cp apps/connect/custom/habits/dist/* "<computer folder>/custom/habits/"
```

- `build` writes `dist/manifest.json`, `dist/plugin.mjs` (the Plugin Server
  and everything it imports) and `dist/ui.html` (the whole page, with its
  script and styles inline), using `customPack` from
  `../../dev/scripts/custom-pack.ts`.
- `ke-connect` finds the folder within a few seconds and runs it as
  `custom-habits/default`. The App lists it under the Computer and draws
  `/` (every habit) and `/h/<id>` (one habit) in its Sandbox.
- In fake mode the App runs it in the tab from `./server`, with no build
  of the server needed. The page still comes from `dist/ui.html`.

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
pnpm -F @kestack/connect-custom-habits test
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
