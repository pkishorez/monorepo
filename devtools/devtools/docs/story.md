# The story of DevTools

DevTools has four parts. `devtools` starts one server on this machine. The
server runs apps in fake mode, and serves a browser app, its RPC, the Kabuki
Sessions and MCP. An agent uses MCP; a person uses the browser app.

## The parts

```text
cli                     `devtools`: start the server
  kabuki                `devtools kabuki <url> --shots`, a client of the RPC
server                  the one process on loopback
  kabuki                the core: a Kabuki app with no screen
    actor-fake-apps     what runs and what ran; starting one and stopping it
      actor-fake-app    one Fake App: its Stories and its pictures
    services
      recent-apps       keeps the folders of those that ran, on disk
      fake-builds       finds an app and runs its `build:fake`
      shots             plays Stories in hidden tabs and pictures each
  rpc                   DevtoolsRpc at /rpc
    contract            Fake Apps and shots, merged into one group
  mcp                   the MCP server at /mcp
    kabuki-tools        the five tools about Fake Apps
  web                   the app's files, /fakes, /shots, and the guard on every request
ui                      the browser app
  actor-app             the Sidebar and the page beside it
    actor-home          Home, empty until projects are designed
    actor-fake-apps     the Fake Apps running and recent, starting and stopping one
    actor-fake-app      one Fake App: its open tabs, and its pictures by Story
    actor-tab           one app open in a browser, with the DevTools drawer's Actor
  replica               what the server says is running, kept as it changes
  services              how the screens reach the server, real and fake
```

## How they work together

`devtools` first asks its port who is there. When it is DevTools, it says
so and stops; otherwise it starts `server`. `server.ts` merges `rpc`,
`mcp` and `web`, each one layer from its `index.ts`, over the core, beside the
server half of [@kestack/devtools-kabuki](../../kabuki/README.md): running
Kabuki apps dial in, and its `kabuki_*` tools join DevTools' own on `/mcp`. In
development, `scripts/dev.mts` runs the same server with Vite in front for the
page.

Starting a Fake App, from the screen or over MCP, calls `startFakeApp` on the
core. It picks the id, runs the app's build for `/fakes/<id>/`, and passes each
line of its output on. Once built, the app is in `FakeApps`, `web` serves its
folder, and every open screen lists it. Its page dials DevTools as a Kabuki
Session, which is how `shots` plays its Stories.

Rebuilding one is `startFakeApp` with `again`: the old build serves until the
new one is done, then the new `FakeApp` takes its place and the old one deletes
its files. Each `FakeApp` holds its own pictures and how far taking them has
come, so every open screen shows the same, and `web` serves each at
`/shots/<id>/<size>/<story>.png`.

The page of an open tab places the drawer's Actor from
`@kestack/devtools-kabuki` and Provides it the `KabukiSession` of that name, so
a press here goes through the server to the app's own tab.

The guard in `web` refuses any request not addressed to `127.0.0.1` or
`localhost` on this port, so a website cannot point its own name at this
machine, and any request from another page's origin, so a site open in the
browser cannot call DevTools. Only `/kabuki/connect` lets every origin in,
since any running app dials it.

DevTools is a Fake App too: `ui/fake.tsx` starts the same screens on a fake
server, with Stories.

What the code cannot say for itself is in
[implementation-notes.md](./implementation-notes.md).

## Where a change goes

| A change like this             | goes here                                 |
| ------------------------------ | ----------------------------------------- |
| A new flag on `devtools`       | `cli/main.ts`                             |
| Something DevTools can do      | an Operation in `server/kabuki`           |
| A new RPC                      | `server/rpc/contract`, then `rpc/<topic>` |
| A new MCP tool                 | `server/mcp/<topic>`                      |
| How an app is built            | `server/kabuki/services/fake-builds`      |
| How a Story's picture is taken | `server/kabuki/services/shots`            |
| Who may call the server        | `server/web/guard.ts`                     |
| What a screen shows            | `ui/actor-app`, and a Story for it        |
