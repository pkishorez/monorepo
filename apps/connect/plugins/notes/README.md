# @kestack/connect-plugin-notes

The notes Local Plugin: notes kept on one Computer and edited live from every device

## Big picture

The first Local Plugin, with no Release Log, and the one to copy when
writing another. It is never in the Catalog: its Package is added to one
Computer's own registry, which runs it and which the App reads it from,
and the App draws its page in a Sandbox with no network of its own until
the User trusts it. What a Local Plugin, its Computer registry, a Sandbox and the Sandbox API
are is in [../../CONTEXT.md](../../CONTEXT.md); why it is shaped this way is
[ADR 0033](../../docs/adr/0033-a-plugin-ships-as-a-package-from-one-of-two-registries.md)
and [ADR 0032](../../docs/adr/0032-a-custom-plugin-runs-in-a-sandbox.md).

Its server is a Plugin Server like todos': `Plugin.define` says what it is,
`Plugin.server` how it runs, and `Plugin.table` keeps its notes in a Std
Table. `Watch` streams every note again after each change, so every open
page, on any device, shows a change as it lands. Each note carries a
version; `Save` is refused with `NoteChanged`, and the note as it is now,
when the version it started from is no longer the latest, so a page offers
to keep its own text or take the other device's. Its MCP tools reach the
same notes.

Its page is React, built with web-platform's components: `src/ui/page.tsx`
is `PluginUi.define(NotesPlugin, { Page })`, which `connect-plugin build`
turns into `ui.mjs` for the App's own page and `ui.html` for a Sandbox. It
reaches its server and the App only through `useHost` and `useLive` from
`PluginUi.hooks(NotesPlugin)`, the same in both: a list at `/`,
one note at `/n/<id>`, autosaving as you type, with the App's own dialog
before a delete and its toast after a copy.

## Exports

### `./api`

| Export         | What it does                                                                    |
| -------------- | ------------------------------------------------------------------------------- |
| `NotesPlugin`  | The Plugin Contract: its name, what it is about, its API and its MCP tools.     |
| `NotesApi`     | The Plugin API: `Watch`, `Create`, `Save`, `Pin` and `Remove`.                  |
| `NotesTools`   | The MCP tools: `list_notes`, `read_note`, `write_note` and `append_to_note`.    |
| `Note`         | One note: its id, title, body, whether it is pinned, its version and its times. |
| `NoteNotFound` | The error for a note the Computer does not have.                                |
| `NoteChanged`  | The error for a save over an older version, carrying the note as it is now.     |
| `Title`        | A note's title, 200 characters at most.                                         |
| `Body`         | A note's body in Markdown, 100,000 characters at most.                          |

### `./server`

| Export    | What it does                                              |
| --------- | --------------------------------------------------------- |
| `default` | The Plugin Server: its table, API handlers and MCP tools. |

### `./ui`

| Export    | What it does                                                                       |
| --------- | ---------------------------------------------------------------------------------- |
| `default` | Its page made with `PluginUi.define`, for fake mode to draw in the App's own page. |

### `./ui.html`

| Export    | What it does                            |
| --------- | --------------------------------------- |
| `default` | Its whole page in one file, once built. |

## Usage

### Put it on a Computer

`pnpm build` writes its Package to `dist/package/`; `plugin:add` builds
it and adds it to a Computer's own registry, where `ke-connect` runs it as
`notes/default` within three seconds and the App lists it in the rail, on
that Computer.

```sh
pnpm -F @kestack/connect-plugin-notes build   # dist/package/: plugin.json, server.mjs, ui.*
pnpm -F connect-dev plugin:add notes          # into dev:real's Computer
pnpm -F @kestack/connect-cloud dev            # or fake mode: on every fake Computer
```

- `connect-plugin build` bundles `src/server.ts` into `server.mjs`, as every
  Plugin's Release is bundled, `src/ui/page.tsx` into `ui.mjs` and `ui.css`
  with the App's shared modules left out, and into `ui.html` with
  everything inlined.
- The App draws it in a Sandbox from `ui.html`, or, once the User trusts
  it on that Computer, in its own page from `ui.mjs` and `ui.css`.

### Save without losing another device's edit

A page saves with the version it started from. Lifted from
`src/tests/server.test.ts`.

```ts
const made = yield * api.Create({ title: 'Plan' });
yield * api.Save({ id: made.id, title: 'Plan', body: 'mine', version: 1 });
const refused =
  yield *
  Effect.flip(
    api.Save({ id: made.id, title: 'Plan', body: 'theirs', version: 1 }),
  );
expect(refused._tag).toBe('NoteChanged');
```

- Every change raises the version by one and is pushed to every `Watch`.
- The page keeps its own text while you type and takes a newer version from
  elsewhere only when it has nothing unsaved.
