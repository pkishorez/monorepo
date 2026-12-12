# No Plugin registry yet: a User adds every Plugin

> **Status:** replaced by [ADR 0062](./0062-official-apps-ship-with-the-deploy-in-a-release-list.md).

> Replaces [ADR 0044](./0044-plugins-are-published-as-github-releases.md)
> in part: the Official Plugins on every Plugin list.

Connect has no Plugin registry for now. A new User's **Plugin list** is
empty, and a Plugin is on it only once the User adds it, with `ke-connect add
<source>` or from the Hub's Settings. Todos, Bookmarks and Video are added
like any other Source, `github.com/pkishorez/monorepo#<plugin>`. Finding
Plugins to add comes later.

Cloud keeps no list of Official Plugins: the deploy no longer writes
`OFFICIAL` into the Worker, the Plugin list is only the User's own rows, no
name is reserved, and the `OfficialPlugin` error goes. The `official` field
stays in the stored Plugin row, the Hub's `PluginEntry` and the Heartbeat
answer, always `false` for now, so the official `bot` (ADR 0043) can use it
later without a schema change.

A PR or demo stage's Plugin doors move the stage after `-plugin`:
`<plugin>-plugin-<stage>.<zone>`, such as `todos-plugin-pr165.kishore.app`.
Cloudflare allows a route's wildcard only at the start of the host, so one
route, `*-plugin-<stage>.<zone>/*`, serves every Plugin a User adds on that
stage, and it never overlaps production's `*-plugin.<zone>/*`. Connect's own
host stays `<stage>-connect.<zone>`.

## Considered Options

- **Keep the Official Plugins on by default**: rejected. A new account
  showed Todos, Bookmarks and Video as Failed on every Computer until a
  Release existed, and the User never chose them.
- **One route per Plugin on a stage**: rejected. A stage cannot know the
  names its Users add, and the routes are fixed at deploy.

## Consequences

- A new account's Computers tab says it has no apps yet, and how to add one.
- A User may add a Plugin named `todos` from any repository.
- A stored row written while a Plugin was official keeps `official: true`,
  and the list shows it as the User's own. Only `todos`, `bookmarks` and
  `video` were ever official; `bot` never was.
- Releases of the repository's Plugins are still published; Cloud no longer
  reads `plugins/` at deploy.
- The Plugin list comes back in name order.
