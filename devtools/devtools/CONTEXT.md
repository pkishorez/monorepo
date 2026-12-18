# DevTools — Context

DevTools is the local developer experience for the tools in this
repository. For now it holds one Tool, Kabuki; a new portal will replace
its app.

## Language

**DevTools**:
The umbrella through which developers access local development tools.
_Avoid_: Tool suite, admin panel.

**Tool**:
A self-contained developer capability presented through DevTools. Kabuki is
the only one now. It is one Actor, its Tool Actor, with its Server half
beside it in one folder.

**Tool Actor**:
A Tool's whole browser side as one plain Kabuki Actor: it starts from its
Input, draws everything below it, and knows nothing of URLs or of the app
around it. What it needs from the DevTools Server comes as Capabilities its
host provides, so any app can mount it alone.
_Avoid_: Tool page, Tool component, widget.

**Tool page**:
Where the DevTools app places one Tool Actor in the URL: `/kabuki`. It hands
the address to the Tool Actor, as its Input at the start and as Props after,
and writes what the Tool Actor Emits back into the address, such as
`?session=`. It keeps no state of its own.
_Avoid_: route, Tool route.

**Server half**:
What a Tool adds to the DevTools Server: its routes, under its own paths,
with its handlers.
_Avoid_: backend, handlers.

**DevTools URL**:
The canonical `127.0.0.1` loopback address through which a developer or a
running app reaches one DevTools instance.

**devtools**:
The command-line program through which developers start the DevTools Server.
It is the binary of the `@kestack/devtools` package; DevTools remains the
name of what it hosts.
_Avoid_: DevTools CLI, kstack.

**DevTools Server**:
One running DevTools instance, reachable at a DevTools URL, that serves the
app and the Server half of every Tool.
_Avoid_: Dev server, daemon.

**Kabuki Session**:
One running Kabuki app connected to a DevTools Server under a unique name,
kept in memory while its socket is open. Defined in the
[DevTools Kabuki context](../kabuki/CONTEXT.md).
_Avoid_: session (on its own), tab, connection.
