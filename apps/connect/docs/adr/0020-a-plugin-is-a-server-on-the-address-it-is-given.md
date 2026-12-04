# A Plugin is a server on the address it is given, and tells Connect its Status

A running Plugin knows four things, each given in its environment, and
nothing else of where or how it runs:

- `PLUGIN_LISTEN`: the address to serve on, such as `127.0.0.1:41234`.
- `PLUGIN_DATA`: the one folder its files go in.
- `CONNECT_URL`: where `ke-connect` answers it.
- `CONNECT_TOKEN`: new on every start.

It serves its Plugin API at `/rpc` and its Plugin MCP at `/mcp` on
`PLUGIN_LISTEN`, and answers only calls carrying its token. It tells
`ke-connect` its Status with `SetStatus`: starting, with a line on what it is
doing; ready; or failed, with why. If it needs the User's other Computers,
it asks for `Directory`. Those two calls are the whole Host API. It logs to
stdout and stderr, which whatever runs it collects.

`ke-connect` serves the Host API once, over HTTP on one port, for every
Plugin it runs, and knows each caller by its token. Its router passes
`/plugins/<plugin>/<instance>/<sha256>/rpc` and `/mcp` to the address it
gave that Instance. The sha256 stays in the path: the App's Plugin UI asks
for the Release it was built with, and a Computer running another gets no
answer, as [ADR 0011](./0011-the-tunnel-serves-the-computer-api-and-each-plugin.md)
had it.

This replaces how [ADR 0004](./0004-a-plugin-server-runs-in-its-own-process.md),
[ADR 0011](./0011-the-tunnel-serves-the-computer-api-and-each-plugin.md) and
[ADR 0019](./0019-a-plugin-asks-ke-connect-through-the-host-api.md) had a
Plugin reached: by a socket file for its calls, a second socket for the Host
API, and Node's IPC channel for ready, its steps and failing. A socket file
or IPC cannot be shared with a Docker container on every platform
([ADR 0021](./0021-a-runner-starts-a-plugin-as-a-process-or-in-docker.md));
an address and a URL can. `Self` goes: `Directory` already marks this
Computer, and a Plugin knows its own name.

## Considered Options

- **Socket files, as before**: rejected. Docker Desktop on macOS cannot pass
  a socket made on one side to the other.
- **The Plugin calls in and holds one line open**, with `ke-connect` sending
  every call back over it: rejected. The Plugin would need no port, but
  `ke-connect` would carry HTTP, WebSockets and MCP inside one line of its
  own making, a small tunnel to write and keep.
- **stdin and stdout as the one channel**: rejected for the same reason,
  though it works for a process and for `docker run -i` alike, and needs no
  token.
- **One variable, `CONNECT_URL`, and a `Hello` call for the rest**:
  rejected. A round trip before anything starts, for no gain, and a Plugin
  is harder to run by hand.

## Consequences

- A port on `127.0.0.1` is open to every program on the machine, where a
  socket file was open only to its owner. The token, checked both ways, is
  what keeps others out.
- Ready is `SetStatus(ready)` within a minute of starting. Failed is
  `SetStatus(failed)`, the Plugin exiting, or that minute passing, and it waits
  for the User as [ADR 0015](./0015-a-stopped-plugin-waits-for-the-user.md)
  has it.
- A Plugin opens its own storage in `PLUGIN_DATA`. The plugin helper in
  `@kestack/connect/plugin` does it for a Plugin, and in fake mode opens
  IndexedDB in the tab instead, so
  [ADR 0013](./0013-fake-mode-runs-each-plugin-server-and-fakes-its-edges.md)
  holds. The helper is a convenience: `ke-connect` relies on the four
  variables and the two calls, never on it.
