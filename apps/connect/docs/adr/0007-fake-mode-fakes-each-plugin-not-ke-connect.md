# Fake mode runs Connect Cloud in the tab and fakes each Plugin, not `ke-connect`

> What a Computer is made of in fake mode is superseded by
> [ADR 0013](./0013-fake-mode-runs-each-plugin-server-and-fakes-its-edges.md):
> the real Plugin Servers on Plugin Fakes of their Edges, not stand-ins.

`pnpm dev` is fake mode (root ADR 0015): one browser tab. The App and the
Cloud API run there as real code, the Cloud API in-process over a database
kept in the tab. Computers are not real `ke-connect` code in the tab. A
Computer is made of its Plugins' **Plugin Fakes**, each Plugin bringing its
own. `ke-connect` only signs in, holds a tunnel and passes each Link to a
Plugin, so what the App and a Plugin UI actually talk to is a Plugin API, and
that is the only place worth faking. `ke-connect` is tested on its own, on its
own Fakes, outside the tab.

Each fake Computer sends real Reports to the tab's own `/rpc/heartbeat`, so
the Cloud API's real Heartbeat code builds the Directory. The tab's database
is IndexedDB, `disposable`, so it survives a reload and a schema change wipes
it. Sign-in is auth-toolkit's Sign-in fake.

`pnpm dev:real` runs everything for real: Connect Cloud under `alchemy dev` at
`connect.kishore.computer`, a real `ke-connect serve` with a real cloudflared
tunnel beside it, and real sign-in. Its data stays in the git-ignored
`apps/connect/dev/.dev/`, never in the folders the User's own Computer uses.

## Considered Options

- **Real `ke-connect` Actors in the tab, Plugin Servers too, with only
  sign-in, the tunnel and files faked**: rejected. It needs a browser build of
  `ke-connect` and of every Plugin Server, to fake a layer the App never
  calls.
- **Three processes on Fakes** (Cloud, App, `ke-connect`): rejected. Each
  would fake the others, so they would never talk to each other.
