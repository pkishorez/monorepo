# A stopped Plugin waits for the User to restart it

A Plugin Server that says it cannot run, or whose process ends, is Failed,
one state for both, with why and its log. It stays stopped until the User
presses Restart on its Status Page or a new Release arrives. `ke-connect`
does not restart it on its own. A Plugin runs in its own process
([ADR 0004](./0004-a-plugin-server-runs-in-its-own-process.md)), so it never
brings down `ke-connect` or another Plugin.

## Considered Options

- **Restart with a backoff that doubles**, as `ke-connect` first did:
  rejected. A Plugin that fails for a reason that doesn't go away restarts
  forever, and the User sees it flicker instead of a reason and a button.
