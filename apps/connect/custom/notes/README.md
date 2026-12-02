# @kestack/connect-custom-notes

A Custom Plugin: notes kept on one Computer and edited live from every device, drawn in a sandboxed page

## Big picture

The first Custom Plugin, and the one to copy when writing another. It is the
User's own kind of Plugin: a folder on one Computer, never in the Catalog,
whose page the App draws in a Sandbox with no network of its own. What a
Custom Plugin, a Sandbox and the Sandbox API are is in
[../../CONTEXT.md](../../CONTEXT.md); why it is shaped this way is
[ADR 0032](../../docs/adr/0032-a-custom-plugin-runs-in-a-sandbox.md).

Its server is a Plugin Server like todos': `Plugin.define` says what it is,
`Plugin.server` how it runs, and `Plugin.table` keeps its notes in a Std
Table. `Watch` streams every note again after each change, so every open
page, on any device, shows a change as it lands. Each note carries a
version; `Save` is refused with `NoteChanged`, and the note as it is now,
when the version it started from is no longer the latest, so a page offers
to keep its own text or take the other device's. Its MCP tools reach the
same notes.

Its page is React, built with web-platform's components and stylesheet into
one `ui.html` by `customPack`. It reaches its server and the App through
`makeSandbox` from `@kestack/connect/plugin/sandbox/react`: a list at `/`,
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

### `./manifest.json`

| Export    | What it does                                        |
| --------- | --------------------------------------------------- |
| `default` | Its manifest: the name, title and what it is about. |

### `./ui.html`

| Export    | What it does                            |
| --------- | --------------------------------------- |
| `default` | Its whole page in one file, once built. |

## Usage

### Put it on a Computer

`pnpm build` writes `dist/` as a Custom Plugin's folder; `install:custom`
builds it and copies it to a Computer, where `ke-connect` runs it within
three seconds and the App lists it under Custom.

```sh
pnpm -F @kestack/connect-custom-notes build   # dist/manifest.json, plugin.mjs, ui.html
pnpm -F connect-dev install:custom notes      # into dev:real's Computer
pnpm -F @kestack/connect-cloud dev            # or fake mode: on every fake Computer
```

- `vite.config.ts` is `customPack(root)`: `vp pack` bundles `src/server.ts`
  into `plugin.mjs`, as every Plugin's Release is bundled, and `vp build`
  inlines the page's script and styles into `ui.html`.
- `public/manifest.json` is copied as it is.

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
