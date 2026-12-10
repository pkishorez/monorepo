# The tunnel serves the Computer API at `/rpc` and each Plugin under `/plugins/`

> **Status:** replaced by [ADR 0041](./0041-three-boxes-three-lines-always-through-the-worker.md).

A Computer's tunnel has two kinds of path, both behind the Key. `/rpc` is
the Computer API, served by `ke-connect` itself, for the App to talk to the
Computer rather than one of its Plugins. `/plugins/<name>/<sha256>/rpc` and
`/plugins/<name>/<sha256>/mcp` pass to that Plugin Server. The `/plugins/`
prefix keeps a Plugin's paths and `ke-connect`'s own paths apart whatever a
Plugin is named. The Heartbeat's answer is still the only thing that says
which Plugins run. The first Computer API call, Report Now, lets the App
make it come at once after the User enables or disables a Plugin, instead
of within 15 seconds.

## Considered Options

- **Plugins at `/<name>/<sha256>/rpc`, as before**: rejected. A Plugin's
  name and `ke-connect`'s own paths would share one space.
- **Connect Cloud pushes changes to `ke-connect`** over a socket it holds
  open: rejected. It needs a second way of saying which Plugins run.
