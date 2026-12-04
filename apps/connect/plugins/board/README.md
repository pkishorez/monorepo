# @kestack/connect-plugin-board

The board Local Plugin: a kanban board kept on one Computer, its cards moved live from every device

## Big picture

A Local Plugin that tells one story as two Kabuki trees with the same
nouns, the board, its columns and its cards
([ADR 0035](../../docs/adr/0035-a-plugin-tells-one-story-as-two-kabuki-trees.md),
after [ADR 0034](../../docs/adr/0034-a-plugin-is-a-contract-a-kabuki-server-and-a-kabuki-tree.md)).
It is never in the Catalog: its Package is added to one Computer's own
registry, and the App draws its page in a Sandbox with no network of its
own until the User trusts it. What a Local Plugin, its Computer registry, a
Sandbox and the Sandbox API are is in [../../CONTEXT.md](../../CONTEXT.md);
why it is shaped this way is
[ADR 0033](../../docs/adr/0033-a-plugin-ships-as-a-package-from-one-of-two-registries.md)
and [ADR 0032](../../docs/adr/0032-a-custom-plugin-runs-in-a-sandbox.md).

The server's tree is one Actor, `src/server/actor-board/`: the Board. It
needs nothing from outside but the host's table, so it has no services, and
`src/server/index.ts` starts it with `Runtime.scoped` over `Plugin.table`
and maps each RPC and MCP tool, one line each, onto one of its Operations:
`watch`, `list`, `add`, `move`, `rename` and `remove`. It is Opening until
it has read every card from the table, so nothing is answered before it
holds the board, then Open, or Failed with why. Each Operation writes the
table first and then tells the Board, and `watch` streams its cards after
each change, so every open page, on any device, shows a move as it lands.
The table is the truth: a Board started after a restart reads it again.

The board has three fixed columns, To do, Doing and Done. Each card keeps a
rank, a number that orders it within its column. A move gives the card a
rank halfway between its new neighbours, so it writes one card. Only when
two neighbours are too close to fit another rank between them is the whole
column renumbered, a step apart, in one transaction. That rule is
`src/server/actor-board/logic/operations/rank.ts`, pure and tested on its own.

Its page is a Kabuki tree, made with `PluginUi.tree`
([a-kabuki-page.md](../../plugin/docs/a-kabuki-page.md)), opened on its one
Instance: the Board, one Column per column and one Card per card. Its
Actors reach the Board's Operations through its API with
`PluginUi.api(BoardPlugin)` and the App with `ConnectUiHost`. One screen at
`/`: the columns side by side from `md:` up and stacked below it. Under a
mouse a card is dragged and dropped between cards. Under a thumb it moves
with its arrow buttons. A tap on its title renames it in place. A delete
asks first in the App's own dialog, and a call that fails shows the App's
toast.

## Exports

### `./api`

| Export         | What it does                                                                       |
| -------------- | ---------------------------------------------------------------------------------- |
| `BoardPlugin`  | The Plugin Contract: its name, title, what it is about, its API and its MCP tools. |
| `BoardApi`     | The Plugin API: `Watch`, `Add`, `Move`, `Rename` and `Remove`.                     |
| `BoardTools`   | The MCP tools: `list_cards`, `add_card`, `move_card` and `remove_card`.            |
| `Card`         | One card: its id, title, column, rank, and when it was added and last changed.     |
| `Listed`       | One card as `list_cards` gives it: its id, title, column and when it last changed. |
| `Column`       | A column of the board: `todo`, `doing` or `done`.                                  |
| `COLUMNS`      | The three columns, left to right.                                                  |
| `CardNotFound` | The error for a card the board does not have.                                      |
| `Title`        | A card's title: trimmed, one to 200 characters.                                    |
| `TITLE_MAX`    | The longest a title may be, 200.                                                   |

### `./server`

| Export    | What it does                                                                                                            |
| --------- | ----------------------------------------------------------------------------------------------------------------------- |
| `default` | The Plugin Server: the Board over its table, its API and MCP tools onto the Board's Operations, for `serve` or `inTab`. |

### `./ui`

| Export    | What it does                                                                   |
| --------- | ------------------------------------------------------------------------------ |
| `default` | The Plugin's page, made with `PluginUi.define` and `PluginUi.tree`: the board. |

### `./ui.html`

| Export    | What it does                                                         |
| --------- | -------------------------------------------------------------------- |
| `default` | The built page in one file, script and styles inline, for a Sandbox. |

## Usage

### Put it on a Computer

`pnpm build` writes its Package to `dist/package/`; `plugin:add` builds
it and adds it to a Computer's own registry, where `ke-connect` runs it as
`board/default` and the App lists it in the rail, on that Computer.

```sh
pnpm -F @kestack/connect-plugin-board build   # dist/package/: plugin.json, icon.svg, server.mjs, ui.*
pnpm -F connect-dev plugin:add board          # into dev:real's Computer
pnpm -F @kestack/connect-cloud dev            # or fake mode: on every fake Computer
```

- `connect-plugin build` bundles `src/server/index.ts` into `server.mjs`,
  and `src/ui/page.tsx` into `ui.mjs` and `ui.css` for the App's own page
  and into `ui.html`, script and styles inline, for a Sandbox.
- `src/server/db/tests/` keeps its table safe to ship,
  `src/server/actor-board/tests/` runs the Board over a table in memory
  through each of its States, and `src/server/tests/` runs the server in a
  tab over RPC and on its address, as `ke-connect` does, over RPC and MCP.

### Move a card

`Move` names the column and the card it goes above, or `null` for the
column's end. Lifted from `src/server/tests/server.test.ts`.

```ts
const a = yield * api.Add({ title: 'A', column: 'todo' });
const b = yield * api.Add({ title: 'B', column: 'todo' });
const d = yield * api.Add({ title: 'D', column: 'doing' });
yield * api.Move({ id: b.id, column: 'doing', before: d.id }); // doing: B, D
yield * api.Move({ id: a.id, column: 'doing', before: null }); // doing: B, D, A
yield * api.Move({ id: a.id, column: 'doing', before: a.id }); // stays put
```

- A card named in `before` that is not in the column, because it moved or
  was deleted on another device, puts the card at the column's end.
- Moving a card above itself, or to where it already is, writes nothing
  and tells no `Watch`.
- An id the board does not have fails with `CardNotFound`.

### Lay out its page

The tree is three Actors: `actor-board` follows `Watch` and owns every
move and drag, each `actor-column` adds a card at its end and says where a
dragged card would land, and each `actor-card` renames, moves or deletes
itself. Lifted from `src/ui/`.

```ts
// src/ui/page.tsx: the ./ui door
export default PluginUi.define(
  BoardPlugin,
  PluginUi.tree(BoardPlugin, {
    page: BoardShape,
    live: Board,
    View: BoardView,
  }),
);

// src/ui/actor-board/logic/commands.ts: a Command reaches its own API and the App
const api = yield * PluginUi.api(BoardPlugin);
const host = yield * ConnectUiHost;
const exit = yield * Effect.exit(api.Move(wanted));
const failed = failedText(exit, 'Could not move the card.');
if (failed !== null) yield * host.toast(failed, 'error');
```

- A move shows at once: the board draws its cards as the move would leave
  them until that move's own call ends, and the next `Watch` has the truth.
- It has no `Nested`: the App's panel shows the Computer it is on.
- `tests/actor.test.ts` mounts the root page with `mount` and
  `instanceApi(BoardPlugin, protocol)`; `tests/view.test.tsx` draws the
  real page in a `HostProvider` with `wires.api` set, as a Sandbox does.
