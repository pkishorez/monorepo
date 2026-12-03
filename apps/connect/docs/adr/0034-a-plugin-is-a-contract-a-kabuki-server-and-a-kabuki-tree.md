# A Plugin is a Contract, a Kabuki server and a Kabuki tree

Every Plugin has one shape, so every Plugin reads the same and the kit has
one thing to support:

```
icon.svg
src/
  plugin.ts        the Contract: name, title, about, API and MCP tools
  server/          the Plugin Server, in the Kabuki guidelines' server shape
    index.ts         Plugin.server(...): the API and the tools, one line each onto a service
    db/              its Std Tables, opened with Plugin.table
    services/<name>/ contract/, real/, and fake/ for an Edge fake mode cannot have
  ui/              the Plugin UI: page.tsx and its Kabuki tree
```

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
React: `PluginLinks` for its Instances and a client of each, and `Host` for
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
- **The hooks page, `useHost` and `useLive`, beside the tree**: kept only
  until notes, board and habits are Kabuki trees; then removed, so a page
  has one way to reach the App.

## Consequences

- `Plugin.starting` is `Plugin.status`. The Host API takes a `Line` and
  still reads `Starting` from a Plugin built before it.
- A Ready Plugin Status may carry `line` and `kind`; a reader that knows
  neither reads it as before. Connect Cloud keeps Statuses at Connection v5.
- `connect-plugin build` takes `src/server/index.ts`, and `src/server.ts`
  until every Plugin has moved.
- The App's rail still takes a Plugin's title from its own `hosted` table
  and draws no icon; reading both from the Package is the App's next step.
