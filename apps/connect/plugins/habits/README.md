# @kestack/connect-plugin-habits

The habits Local Plugin: daily habits kept on one Computer, ticked off from any device, with streaks

## Big picture

Habits shows what a Local Plugin is when it needs nothing from outside but
the host's table. Its story is told twice, with the same nouns, as two
Kabuki trees
([ADR 0035](../../docs/adr/0035-a-plugin-tells-one-story-as-two-kabuki-trees.md)):

```
server  Habits          every habit and the days it was done; Opening, then Open or Failed
page    Habits          every habit, from Watch, and today's date
          HabitList       each habit's last 14 days to tick off, and a new habit
          Habit           one habit's streaks, its twelve weeks, rename and delete
```

The server's tree is one Actor, `src/server/actor-habits/`. It reads every
habit and every day it was done from its std-toolkit table while
`Opening`, then holds them while `Open`, or is `Failed` with why when the
table cannot be read, and every Operation fails with it; each change is written to the
table first, then to the tree, so a tree started again reads back what it
had. Its Operations are the Contract: `src/server/index.ts` starts it with
`Runtime.scoped` over the host's table and maps each RPC and MCP tool,
one line each, onto one of them. It has no services, so there is no
`serve.ts` or `fake.ts`.

Its server never decides what day it is. The page, or the agent calling
its MCP tools, sends each day as a `YYYY-MM-DD` string in the user's own
timezone. The day maths both trees run is in the Contract,
`src/contract/index.ts`, with no IO and all date math in UTC, so a change
of the clocks never adds or loses a day, and the page and the MCP tools
count a streak the same way.

Every change goes out on `Watch` as the whole list, oldest habit first, and
every open page redraws from it. A tick shows on the page as soon as it is
pressed, and turns back with an error toast if the call fails. What a
Local Plugin, a Sandbox and the Sandbox API are is in
[../../CONTEXT.md](../../CONTEXT.md); why it ships this way is
[ADR 0033](../../docs/adr/0033-a-plugin-ships-as-a-package-from-one-of-two-registries.md)
and [ADR 0032](../../docs/adr/0032-a-custom-plugin-runs-in-a-sandbox.md).

## Exports

### `./api`

| Export          | What it does                                                                                    |
| --------------- | ----------------------------------------------------------------------------------------------- |
| `HabitsPlugin`  | The Plugin Contract: its name, title, what it is about, its API and its MCP tools.              |
| `HabitsApi`     | The Plugin API: `Watch`, `Add`, `Rename`, `Mark` and `Remove`.                                  |
| `HabitsTools`   | The MCP tools: `list_habits`, `mark_habit`, `add_habit` and `remove_habit`.                     |
| `Habit`         | One habit: its id, name, when it was added, and every day it was done.                          |
| `Listed`        | One habit as `list_habits` gives it: its id, name, current streak and days done in the last 30. |
| `HabitNotFound` | The error for a habit the Computer does not have.                                               |
| `Name`          | A habit's name: trimmed, one to 80 characters.                                                  |
| `NAME_MAX`      | The longest a name may be, 80.                                                                  |
| `Day`           | A day on the calendar, as `YYYY-MM-DD`; `2026-02-29` is refused.                                |
| `isDay`         | Whether a string is a real day on the calendar, as `YYYY-MM-DD`.                                |
| `dayOf`         | The day a `Date` falls on where the device is.                                                  |
| `addDays`       | The day a number of days after another, or before it.                                           |
| `weekdayOf`     | A day's weekday, Monday first, from 0 to 6.                                                     |
| `lastDays`      | The days that end on a day, oldest first.                                                       |
| `weeksEnding`   | Whole weeks, Monday to Sunday, the last holding a day.                                          |
| `doneIn`        | The days done within the days that end on a day, once each and in order.                        |
| `currentStreak` | Days in a row up to a day, or up to the day before while that day is not done.                  |
| `longestStreak` | The longest run of days in a row.                                                               |

### `./server`

| Export    | What it does                                                                                                                          |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `default` | The Plugin Server: the `Habits` tree over its table, its API and MCP tools mapped onto the tree's Operations, for `serve` or `inTab`. |

### `./ui`

| Export    | What it does                                                                                              |
| --------- | --------------------------------------------------------------------------------------------------------- |
| `default` | The Plugin's page, made with `PluginUi.define` and `PluginUi.tree`: every habit at `/`, one at `/h/<id>`. |

### `./ui.html`

| Export    | What it does                                                             |
| --------- | ------------------------------------------------------------------------ |
| `default` | The built page in one file, its script and styles inline, for a Sandbox. |

## Usage

### Build it and put it on a Computer

```sh
pnpm -F @kestack/connect-plugin-habits build
pnpm -F connect-dev plugin:add habits
```

- `build` runs `connect-plugin build`, which wraps `src/server/index.ts` in
  `serve` and writes its Package to `dist/package/`: `server.mjs`, `ui.mjs`
  and `ui.css` (the page, for the App to draw itself), `ui.html` (the whole
  page in one file), `icon.svg` and `plugin.json`. `plugin:add` adds it to
  a Computer's own registry.
- `ke-connect` runs it as `habits/default` within a few seconds. The App
  lists it in the rail on that Computer and draws its page in a Sandbox,
  or in its own page once trusted.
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

- The API and the MCP tools are one-liners onto the Operations of the
  `Habits` tree in `src/server/actor-habits/`, which alone reads and writes
  the table in `src/server/db/`.
- The agent always gives the day. `list_habits` takes `today` for the same
  reason: the server has no timezone to work it out in.
- `remove_habit` deletes the habit, then every day it was done.
- `src/server/actor-habits/tests/` runs the tree on an in-memory table: it
  stays `Opening` until it has read the table, is `Failed` on one it cannot
  read, and a tree started again over the same table holds what the first
  one wrote.

### Draw a page on one Instance

```ts
// src/ui/page.tsx: the ./ui door
export default PluginUi.define(
  HabitsPlugin,
  PluginUi.tree(HabitsPlugin, {
    page: HabitsShape,
    live: Habits,
    View: HabitsView,
  }),
);

// src/ui/actor-habits/logic/workers.ts: its own API, on the one Instance it is opened on
const api = yield * PluginUi.api(HabitsPlugin);
yield *
  Stream.runForEach(api.Watch(), (habits) =>
    set({ _tag: 'Heard', habits, count }),
  );

// a Command tells the User through the App
const host = yield * ConnectUiHost;
yield * host.toast(`Could not mark “${name}”. Try again.`, 'error');
```

- `actor-habits/` is the root page, at `/`: it reads the habits from
  `Watch` and today's date, and places `actor-habit-list/` (every habit,
  its last 14 days to tick, and a new habit added) and
  `actor-habit/` (one habit's streaks, its twelve-week grid,
  renaming and deleting it) for the `Habit` page at `/h/:id`.
- It reaches its API only with `PluginUi.api`, the App only through
  `ConnectUiHost` (toasts and the confirm before a delete), and moves with
  `Router.push`. It has no nested panel: a Sandbox draws only its page.
- `src/ui/actor-habits/tests/` covers its logic, mounts the tree with
  `mount` and `instanceApi` over the real server in the tab, and draws the
  real page in a `HostProvider` with `wires.api` set, as a Sandbox does.
- `src/server/tests/` runs the Plugin Server with `inTab` and calls
  `HabitsApi` over RPC; `src/server/db/tests/` keeps its table safe to
  ship; `src/tests/` covers the day math.
