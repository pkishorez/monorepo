# DevTools — Context

DevTools is the local host for Kabuki apps: a server on this machine, its
MCP, a browser app and the `devtools` command.

## Language

**DevTools**:
The place where developers and their agents see and drive the Kabuki apps
running on this machine.
_Avoid_: Tool suite, admin panel, portal.

**devtools**:
The command-line program that starts the DevTools Server. It is the binary
of the `@kestack/devtools` package.
_Avoid_: DevTools CLI.

**DevTools Server**:
One running DevTools instance on loopback, `127.0.0.1:14400` by default.
It serves the app, the Kabuki Sessions and MCP. One runs per port.
_Avoid_: Dev server, daemon.

**DevTools URL**:
The canonical `127.0.0.1` address through which a developer, an agent or a
running app reaches one DevTools Server.

**Kabuki Session**:
One running Kabuki app, a web page or a program, connected to a DevTools Server under a unique name,
kept in memory while its socket is open, listed as Reconnecting while it
may dial again, and gone from the list after. An agent reaches it with the `kabuki_*` MCP tools. Defined in the
[DevTools Kabuki context](../kabuki/CONTEXT.md).
_Avoid_: session (on its own), tab, connection.

**Tool**:
One part of DevTools with its own Sidebar section and its own pages, such
as **Kabuki apps** and the **Workbench**. The shell places each one; a new
Tool joins as one more section and one more Route.
_Avoid_: feature (in the UI), plugin, module.

**Kabuki apps**:
The first Tool, and its Sidebar section: the live Kabuki Sessions as a
tree, each app a folder that folds and stays folded on this device, and
under it its Sessions, each Connected or Reconnecting. Tapping one opens its
**Kabuki app page**.
_Avoid_: open tabs, remotes, devices.

**Kabuki app page**:
The page of one Kabuki Session, `/kabuki-apps/<name>`, with its Flows. It stays open while the Session is gone, and picks it up
again when that name dials back.
_Avoid_: tab page, remote.

**Workbench**:
The Tool that lists Projects and what runs in them. A
[Workbench](../workbench/CONTEXT.md) itself is what one `workbench.ts`
describes; that file holds the words App, Way, Instance and Data.
_Avoid_: dashboard, launcher.

**Project**:
One git repository added to the Workbench by its folder, kept on this
computer until it is removed. Named for its folder.
_Avoid_: repo, workspace.

**Worktree**:
One git worktree of a Project whose folder is on this computer now. One
deleted from the disk is not listed. Its Apps come from the `workbench.ts`
at its root.
_Avoid_: branch, checkout.

**Instance**:
One App of one Worktree as the Workbench runs it, with its own status, log,
address and data, kept in `.workbench/` in that Worktree. It is Running while
its process is alive, Failed when its build fails or it ends by itself, and
Stopped when someone stopped it or DevTools itself stopped.
_Avoid_: process, service, container.

**Browser**:
One Chrome or Safari the Workbench opened on a running web app, without a
window and with a sign-in of its own, until it is stopped or its app is. Chrome
is a computer's, Safari an iPhone's. Its name says
where it runs, such as `browser-1.ui.connect.main.shop`, and is its Kabuki
Session's name.
_Avoid_: preview, tab, window.

**Tests page**:
The page of the Scenarios of one group of a Worktree's Apps, in their Sections:
play them, and see how each went the last time, step by step. Above them, **On
fakes** leads to each app open there in fake mode, to play its
Flows.
_Avoid_: test runner, report.

**Process**:
One command, or one server of static files, that ends with DevTools. It knows
nothing of Apps; an Instance has one at a time.
_Avoid_: Instance, task.

**Flows build**:
An app on its fakes, built by `flows_build` and served by DevTools at
`/flows/<project>/<worktree>/<app>/`, with the Flows an agent flagged on top.
Each app of each Worktree has one, until the Worktree is deleted.
_Avoid_: preview, deployment, Fake App

**Tunnel**:
The one public link to all of DevTools, on only while someone asked for it. It
carries a key, and never reaches MCP.
_Avoid_: share link, host
