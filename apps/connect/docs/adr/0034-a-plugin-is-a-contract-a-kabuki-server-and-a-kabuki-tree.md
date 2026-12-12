# A Plugin is a Contract, a Kabuki server and a Kabuki tree

> **Status:** replaced by [ADR 0042](./0042-a-plugin-is-tables-actions-and-a-ui.md).

Every Plugin has one shape, so every Plugin reads the same and the kit has
one thing to support:

```
icon.svg
src/
  plugin.ts        the Contract: name, title, about, API and MCP tools
  tests/           tests of the Contract's own pure logic, when it has some
  server/          the Plugin Server, in the Kabuki guidelines' server shape
    index.ts         the ./server door: Plugin.server(...) on its real services
    serve.ts         with Edges: the server on any Edges, the API and tools one line each
    fake.ts          with Edges: the ./fake door, the same server on the fakes
    db/              its Std Tables, opened with Plugin.table
    services/<name>/ contract/, real/, and fake/ for an Edge fake mode cannot have
    tests/           the server end to end, over RPC and MCP
  ui/              the Plugin UI: page.tsx and its Kabuki tree
```

A Plugin with no Edges maps its API and tools in `index.ts`, as todos does.
A Plugin with Edges, as bot, code and video, maps them once in `serve.ts`,
a function of its Edges: `index.ts` gives it the real ones and `fake.ts` the
fakes, so the `./fake` door never loads the Node code behind a real Edge
into the App's tab. Only `index.ts`, `serve.ts` and `fake.ts` import a
service's `real/` or `fake/`.

What both halves of a Plugin read lives in its Contract: an entity the API
sends as it is (`db/` re-exports it rather than define it twice), and pure
logic both run, such as habits' day maths. A constant only a service's
implementations share is a static on its service class, as
`Harnesses.COMMANDS`.

A Plugin depends on the kit, `effect`, `std-toolkit`, `kabuki` and
`web-platform`, and on nothing of `ke-connect`, Connect Cloud or another
Plugin; another Plugin reaches it only at run time, through the Directory
and its MCP. Everything outside it is its host, Connect: `ke-connect` for
the server, through `Plugin.*`, and the App for the UI, through `PluginLinks`
and `Host`.

**Status.** A Plugin says what it is doing with `Plugin.status(text, kind)`,
any text, at any time, with a kind: success, warning or danger. The
lifecycle stays `ke-connect`'s, from facts it has: Preparing, Starting until
the server listens, Ready, Failed, Stopped. While Starting the dot is amber
and the line is shown; once Ready the kind colours the dot green, amber or
red, and the line is said beside it, never the colour alone. Ready clears a
success line set while starting, which only said how far it had got; a
warning or danger stays. A line is sent once, without retries: it is
best-effort, and the Host API answers before any Instance starts.

**Identity.** The title is in the Contract and the icon is the Plugin's
`icon.svg`; both are in its Package's `plugin.json`.

**UI.** A Plugin UI is a Kabuki tree, drawn by `PluginUi.tree`; its View is
a pure render of the tree. Its Actors reach the App through Services, never
React: an official Plugin's page, opened on every Instance of the Account,
through `PluginLinks`; a Local Plugin's page, opened on one Instance,
through `InstanceApi` and `PluginUi.api`; and both through `Host` for
toasts, confirms, copying and opening a link.

## Considered Options

- **A flat `src/` of `db/`, `services/` and `server.ts`**: rejected. It
  is shorter, but it is a second server shape beside the Kabuki one, and
  code and video's Edges had no place in it.
- **Drop `Plugin.table` and let a Plugin open SQLite itself**: rejected.
  Fake mode runs the real server in a tab ([ADR 0013](./0013-fake-mode-runs-each-plugin-server-and-fakes-its-edges.md)),
  where only the host can give it IndexedDB in place of SQLite.
- **A fixed set of Statuses for the Plugin** (Starting, Working, Degraded):
  rejected. A Plugin only knows what it is doing; a line and a kind say
  that, and the lifecycle comes from what `ke-connect` sees.
- **The colour from the line itself**, such as a line that is `ready`:
  rejected. A magic word breaks on its case and lets a Plugin say it is
  ready before it listens.
- **The hooks page, `useHost` and `useLive`, beside the tree**: removed
  once notes, board and habits became Kabuki trees, so a page has one way
  to reach the App.
- **`index.ts` imported by `fake.ts`**: rejected. `index.ts` binds the real
  Edges, so the fake door would pull `node:fs`, a harness or
  `sherpa-onnx-node` into the App's tab.

## Consequences

- `Plugin.starting` is `Plugin.status`. The Host API takes a `Line` and
  still reads `Starting` from a Plugin built before it.
- A Ready Plugin Status may carry `line` and `kind`; a reader that knows
  neither reads it as before. Connect Cloud keeps Statuses at Connection v5.
- `connect-plugin build` takes `src/server/index.ts`.
- A page with nothing to route to draws nothing: notes and habits no longer
  show their list for a path they do not have, which the App never opens.
- The App's rail still takes a Plugin's title from its own `hosted` table
  and draws no icon; reading both from the Package is the App's next step.
