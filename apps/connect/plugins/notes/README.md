# @kestack/connect-plugin-notes

The notes Local Plugin: notes kept on one Computer and edited live from every device

## Big picture

The first Local Plugin, with no Release Log, and the one to copy when
writing another. It is never in the Catalog: its Package is added to one
Computer's own registry, which runs it and which the App reads it from,
and the App draws its page in a Sandbox with no network of its own until
the User trusts it. What a Local Plugin, its Computer registry, a Sandbox and the Sandbox API
are is in [../../CONTEXT.md](../../CONTEXT.md); why it is shaped this way is
[ADR 0034](../../docs/adr/0034-a-plugin-is-a-contract-a-kabuki-server-and-a-kabuki-tree.md),
[ADR 0033](../../docs/adr/0033-a-plugin-ships-as-a-package-from-one-of-two-registries.md)
and [ADR 0032](../../docs/adr/0032-a-custom-plugin-runs-in-a-sandbox.md).

It tells one story as two Kabuki trees with the same noun, Notes
([ADR 0035](../../docs/adr/0035-a-plugin-tells-one-story-as-two-kabuki-trees.md)).
It has no outside services: its server is one Actor, `Notes`, over its Std
Table, `Plugin.table`, and `src/server/index.ts` runs it and maps each API
call and MCP tool, one line each, to one of its Operations. `Notes` is
`Opening` until it has read every note from the table, the truth across a
restart, and holds every ask until then, or fails it with why when the
table cannot be read and it is `Failed`; once `Open` its Model is the notes,
so `Watch` streams them again after each change, to every open page on any
device. A change waits its turn and is written one at a time. Each note
carries a version; `Save` is refused with `NoteChanged`, and the note as it
is now, when the version it started from is no longer the latest.

Its page is a Kabuki tree made with `PluginUi.tree`, opened on its one
Instance ([docs/a-kabuki-page.md](../../plugin/docs/a-kabuki-page.md)): a
list at `/`, one note at `/n/<id>`, routed by Kabuki's Router. Its Actors
reach their own API only through `PluginUi.api(NotesPlugin)`, and the App
only through `ConnectUiHost`: its dialog before a delete, its toast after a copy. A
note saves 600 ms after typing stops, one save at a time, keeps its own text
while it has something unsaved, and offers to keep it or take the other
device's when another device saved first. A note left with a change not yet
saved keeps its editor until the change is.

## Usage

### Put it on a Computer

`pnpm build` writes its Package to `dist/package/`; `plugin:add` builds
it and adds it to a Computer's own registry, where `ke-connect` runs it as
`notes/default` within three seconds and the App lists it in the rail, on
that Computer.

```sh
pnpm -F @kestack/connect-plugin-notes build   # dist/package/: plugin.json, server.mjs, ui.*, icon.svg
pnpm -F connect-dev plugin:add notes          # into dev:real's Computer
pnpm -F @kestack/connect-cloud dev            # or fake mode: on every fake Computer
```

- `connect-plugin build` bundles `src/server/index.ts` into `server.mjs`, as
  every Plugin's Release is bundled, `src/ui/page.tsx` into `ui.mjs` and
  `ui.css` with the App's shared modules left out, and into `ui.html` with
  everything inlined, and copies `icon.svg` beside them.
- The App draws it in a Sandbox from `ui.html`, or, once the User trusts
  it on that Computer, in its own page from `ui.mjs` and `ui.css`. Either
  way it is opened on its one Instance and has no nested panel.

### Lay out a Local Plugin like this one

```
icon.svg                              its icon, shipped in its Package
src/
  contract/index.ts                   the Plugin Contract: the ./api door
  server/
    index.ts                          the Plugin Server: the ./server door
    db/                               its Std Table and the Note on it
    actor-notes/                      Notes: read from the table, written one change at a time
    tests/                            the server end to end, in a tab and on its address
  ui/
    page.tsx                          PluginUi.define(...): the ./ui door
    actor-notes/                      Notes, its root page: the list and each note
      children/actor-note-list/       search, open, a new note
      children/actor-note-editor/     one note: autosave, conflicts, pin, copy, delete
```

```ts
// src/server/index.ts: the tree on the host's table, each call one line onto an Operation
const { root } =
  yield *
  Runtime.scoped(Notes, {
    layer: Layer.succeedContext(yield * Plugin.table(notesTable)),
  });
const notes = root.operations;
// Save: (saved) => Plugin.answer(notes.save(saved)),

// src/ui/page.tsx
export default PluginUi.define(
  NotesPlugin,
  PluginUi.tree(NotesPlugin, {
    page: NotesShape,
    live: Notes,
    View: NotesView,
  }),
);

// an Actor's Command reaches its own Instance, and the App
const api = yield * PluginUi.api(NotesPlugin);
const host = yield * ConnectUiHost;
```

- `src/server/actor-notes/tests/actor.test.ts` runs `Notes` on an in-memory
  table: what it opens on after a restart, an ask held while `Opening`, a
  turn passed on by an ask refused or given up, and `Failed` on a table it
  cannot read.
- The root page reads `Watch` once, as its `data`, and hands each Child the
  notes as Props. It keeps an editor for the open note, and for each note
  left with a change not yet saved, until that editor says it has settled.
- `src/ui/actor-notes/tests/actor.test.ts` mounts the root page with
  `@kestack/connect-plugin/testing`, its server in a tab through
  `instanceApi`; `view.test.tsx` draws the real page in a `HostProvider`
  with `wires.api` set, as a Sandbox does.

### Save without losing another device's edit

A page saves with the version it started from. Lifted from
`src/server/tests/server.test.ts`.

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
- The page keeps its own text while it has something unsaved and takes a
  newer version from elsewhere only when it has nothing unsaved.
