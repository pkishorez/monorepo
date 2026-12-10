# A Version carries its tables, and a forced one starts them afresh

> **Status:** partly replaced by [ADR 0042](./0042-a-plugin-is-tables-actions-and-a-ui.md) and [ADR 0044](./0044-plugins-are-published-as-github-releases.md). Tables are declared in `Plugin.define`; the CLI, not Cloud, checks them before it switches; `ke-connect update --force` replaces `upload --force`. Setting aside stands.

A Plugin Server names every Std Table it opens in `Plugin.server`'s
`tables`. `connect-plugin build` asks the built server `--describe` for
their std-toolkit snapshots and writes them to `tables.json`, listed in
`plugin.json` and hashed like every other file of the Version. On a
Computer, `Plugin.table` refuses a table that is not declared, so no table
escapes the check.

Cloud diffs each Uploaded Version's tables against every snapshot stored by
an earlier Version of that Plugin, kept even after it is deleted, and
refuses a breaking or unverifiable change with the table, the entity and
the change. `ke-connect upload --force` takes it anyway and marks the
Version fresh. Before a Computer first runs a fresh Version, the CLI sets
the Plugin's database aside, renaming `plugin.db` and its `-wal`, `-shm` and
`-journal` to `plugin.<previous hash>.db` beside them; its Assets stay and
nothing is deleted. This is the third time the CLI touches Plugin data, and
the User asked for it.

One of Yours is keyed `<name>--<owner tag>` on a Computer, the same as its
Plugin UI's subdomain, so an Official Plugin that later takes its name
never shares its folder.

## Considered Options

- **Learn the tables by running the server once at build** and recording
  what it opens: rejected. A table opened lazily, or only on some path,
  would be missed, and the build would need a database to run it on.
- **Read the tables from the source** with a convention such as a
  `src/server/db` door: rejected. It ties the check to a folder layout the
  kit does not own, and a table opened from elsewhere is missed.
- **Declare them in `Plugin.server`**, checked when they are opened:
  chosen. The build learns them without running anything but `--describe`,
  and a Plugin cannot open a table the Upload did not check.
- **Wipe or keep a copy of the data on a forced Version**: rejected. A
  Plugin's data may be large and only the User may delete it; renaming it
  aside costs nothing and leaves it to them.

## Consequences

- A Plugin that adds a table declares it, or it fails to start.
- `--force` is the only way past the check, and only when it would break;
  a forced Version that breaks nothing is not fresh.
- An old Plugin Server that declares no tables uploads with none to check.
