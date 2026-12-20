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
    actor-fake-apps     the Projects and apps it keeps, and the builds it serves; adding, building, removing one
      actor-fake-app    one Fake App: its Scenes, and taking their pictures
    services
      kept-apps         keeps the lists of Projects and apps, with their ids, in DevTools' folder
      repositories      reads the disk: folders, where a folder is in git, worktrees, packages
      fake-builds       finds an app, and keeps its build
      shots             plays Scenes in hidden tabs and pictures each
  rpc                   DevtoolsRpc at /rpc
    contract            Fake Apps, Projects and shots, merged into one group
    projects            reads the disk for the screens, and adds and removes a Project
  mcp                   the MCP server at /mcp
    kabuki-tools        the four tools about Fake Apps
  web                   the app's files, /fakes, and the guard on every request
ui                      the browser app
  actor-app             the Sidebar and the page beside it
    actor-projects      Home: every Project kept; adding one from its top folder, removing one
      actor-folder-picker  the folders of this computer, to open a repository at
    actor-fake-apps     every Fake App kept, by Project and worktree: rebuilding, removing one; and every open tab
      actor-add-app     adding one: a Project, then a worktree, then a package
    actor-fake-app      one Fake App: the app in a frame, beside its Panel, built first when it has no build
    actor-tab           one app open in a browser, with the Panel's Actor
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

A Project is a git repository, kept by the folder of its main checkout in
`projects.json` beside the list of apps. Home lists them; adding one browses the
folders of this computer through `ListFolders` and opens the top folder of a
repository. On its first start `FakeApps` makes a Project of the repository of
each app it keeps. `repositories` reads all of it from the files of `.git`, with
no `git` process: the worktrees from `.git/worktrees/*/gitdir`, each branch from
its `HEAD`, and the packages from the globs of `pnpm-workspace.yaml` or of
`package.json`'s `workspaces`. It reads only a full path to a folder that is
there.

An app is its folder. Adding one, from a Project's worktree on the screen or as
`startFakeApp` starts, finds the app around the folder, reads where it lives in
git, and keeps it in
`FakeApps` under an id that never changes, saved by `kept-apps` with the
folder in `fake-apps.json`, in DevTools' folder of
[@kestack/cli-platform](../../../platform/cli-platform/README.md).
`startFakeApp` then runs the app's build for `/fakes/<id>/` into `builds/<id>/`
there, and passes each line of its output on. Once built, `web` serves that
folder, and every open screen shows it. Its page dials DevTools as a Kabuki
Session, which is how `shots` plays its Scenes.

Rebuilding one is `startFakeApp` with `again`: the build goes into a folder
beside the old one, which serves until the new one is done and is then swapped
out and deleted. Builds are kept until the app is Removed: when DevTools starts,
`FakeApps` reads the list and serves every build there is. Watching the list
reads again where each app lives, so a deleted worktree shows as a folder not
found. A `FakeApp` takes the pictures of its Scenes for MCP and the CLI, which
save them in a folder; the server keeps none.

The page of an open tab places the Panel's Actor from
`@kestack/devtools-kabuki` and Provides it the `KabukiSession` of that name, so
a press here goes through the server to the app's own tab. A Fake App's page
shows the app in a frame, asked with `askingFor(url, id, { embedded: true })`
for a Kabuki Session named for its id and no Panel of its own, and places that
same page of an open tab beside it.

The guard in `web` refuses any request not addressed to `127.0.0.1` or
`localhost` on this port, so a website cannot point its own name at this
machine, and any request from another page's origin, so a site open in the
browser cannot call DevTools. Only `/kabuki/connect` lets every origin in,
since any running app dials it.

DevTools is a Fake App too: `ui/fake.tsx` starts the same screens on a fake
server, with Scenes.

What the code cannot say for itself is in
[implementation-notes.md](./implementation-notes.md).

## Where a change goes

| A change like this             | goes here                                 |
| ------------------------------ | ----------------------------------------- |
| A new flag on `devtools`       | `cli/main.ts`                             |
| Something DevTools can do      | an Operation in `server/kabuki`           |
| A new RPC                      | `server/rpc/contract`, then `rpc/<topic>` |
| A new MCP tool                 | `server/mcp/<topic>`                      |
| How an app is built            | `server/services/fake-builds`             |
| How the disk or `.git` is read | `server/services/repositories`            |
| How a Scene's picture is taken | `server/services/shots`                   |
| Who may call the server        | `server/web/guard.ts`                     |
| What a screen shows            | `ui/actor-app`, and a Scene for it        |
