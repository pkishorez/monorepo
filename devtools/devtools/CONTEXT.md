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
One running Kabuki app connected to a DevTools Server under a unique name,
kept in memory while its socket is open, listed as Reconnecting while it
may dial again, and gone from the list after. An agent reaches it with the `kabuki_*` MCP tools. Defined in the
[DevTools Kabuki context](../kabuki/CONTEXT.md).
_Avoid_: session (on its own), tab, connection.

**Tool**:
One part of DevTools with its own Sidebar section and its own pages, such
as **Kabuki apps**. The shell places each one; a new Tool, such as the
Workbench, joins as one more section and one more Route.
_Avoid_: feature (in the UI), plugin, module.

**Kabuki apps**:
The first Tool, and its Sidebar section: the live Kabuki Sessions as a
tree, each app a folder that folds and stays folded on this device, and
under it its Sessions, each Connected or Reconnecting. Tapping one opens its
**Kabuki app page**.
_Avoid_: open tabs, remotes, devices.

**Kabuki app page**:
The page of one Kabuki Session, `/kabuki-apps/<name>`, where the Inspector
sees and controls it. It stays open while the Session is gone, and picks it up
again when that name dials back.
_Avoid_: tab page, remote.

**Inspector**:
The Kabuki Inspector of [@kestack/devtools-kabuki](../kabuki/CONTEXT.md),
placed for one Kabuki Session by its name, on a Kabuki app page or in any
other Tool, its tree and Instance side by side. The tab last chosen is kept
on this device.
_Avoid_: panel, drawer.
