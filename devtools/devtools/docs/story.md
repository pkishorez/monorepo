# The story of DevTools

DevTools has four parts. `devtools` starts one server on this machine. The
server serves a browser app, its RPC, the Kabuki Sessions and MCP. The app
opens a project and shows one of its worktrees. An agent uses MCP; a person
uses the app.

## The parts

```text
cli                  `devtools`: start the server, and take shots
server               the one process on loopback
  contracts          all it offers, by topic
    projects         RPC: recent projects, worktrees, branches
    kabuki           RPC SaveShots, and the MCP tool kabuki_shots
  rpc                the handlers of each RPC group
  mcp                the handlers of each MCP Toolkit
  services/shots     plays Stories in hidden tabs and saves a picture of each
  http               the app's page, who may call, the /mcp endpoint
ui                   the browser app
  home               the recent projects, and opening one
  worktree           the Sidebar, its worktree switcher, and the page
  services/projects  how the screens reach the projects RPC
```

## How they work together

`devtools` first asks its port who is there. When it is DevTools, it says
so and stops; otherwise it starts `server`. The server mounts each RPC
group and MCP Toolkit beside the server half of
[@kestack/devtools-kabuki](../../kabuki/README.md): running Kabuki apps
dial in at `/kabuki/connect`, and its `kabuki_*` tools join DevTools' own
on `/mcp`. In development, `scripts/dev.mts` runs the same server with Vite
in front for the page.

`rpc/` and `mcp/` only answer their contracts. What takes work lives in
`services/`, called the same way from both: `SaveShots` and `kabuki_shots`
both run `services/shots`.

In the browser, `start.tsx` mounts two routes. `/` is Home: it lists the
recent projects and opens one by its folder, at its main worktree.
`/worktree?path=` is one worktree, in a Sidebar: its header names the
project, and the worktree button switches to another one or checks a
branch out in a new worktree. What the page shows of a worktree comes next.

What the code cannot say for itself is in
[implementation-notes.md](./implementation-notes.md).

## Where a change goes

| A change like this              | goes here                                         |
| ------------------------------- | ------------------------------------------------- |
| A new flag on `devtools`        | `cli/main.ts`                                     |
| Something new the server offers | `server/contracts/<topic>`, then `rpc/` or `mcp/` |
| Work both RPC and MCP need      | `server/services/<name>`                          |
| Who may call the server         | `server/http`                                     |
| How a Story's picture is taken  | `server/services/shots`                           |
| What Home shows                 | `ui/home/actor-home`                              |
| What a worktree shows           | `ui/worktree/actor-worktree`                      |
