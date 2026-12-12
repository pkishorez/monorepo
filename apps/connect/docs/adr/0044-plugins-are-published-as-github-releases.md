# Plugins are published as GitHub Releases; the CLI checks tables before switching

> **Status:** partly replaced by [ADR 0062](./0062-official-apps-ship-with-the-deploy-in-a-release-list.md): Connect's own Plugins come from the release list its Cloud serves, named by hash, not from a GitHub address.

> **Status:** partly replaced by [ADR 0046](./0046-no-plugin-registry-yet-a-user-adds-every-plugin.md). No Plugin is on a Plugin list until the User adds it; there are no Official Plugins on it.

> Replaces [ADR 0038](./0038-every-plugin-is-in-the-users-collection.md),
> and [ADR 0040](./0040-a-version-carries-its-tables-and-a-forced-one-starts-afresh.md)
> and [ADR 0024](./0024-the-release-log-describes-the-plugin-and-each-release.md)
> in part.

A Plugin's **Source** is a GitHub address,
`github.com/<owner>/<repo>#<plugin>`, or a local folder. For an address, the
CLI takes the newest Release tagged `<plugin>@<version>` and downloads its
`<plugin>-<version>.tgz` asset. A local folder, the CLI builds; it is for
development and end-to-end tests, and replaces `KE_PLUGIN_SOURCES`.

Each User has one **Plugin list**, kept by Cloud: the Official Plugins, on
by default, and the Sources they added. They edit it from the CLI or the
Hub. Every Computer follows it through the Heartbeat answer.

Before the CLI switches a Plugin to a newer Version, it checks the new
`tables.json` against the `tables.json` of every Version it has run on
that Computer, which it keeps beside the Plugin data and never reads from
the data itself. If the new tables would break what those Versions
stored, the CLI keeps the old Version running
and reports why in its Status. `ke-connect update <plugin> --force` takes
it anyway: the CLI sets the old database aside, renamed beside itself and
never deleted, and the new Version starts its tables afresh.

The Upload API, R2 Plugin files, the Collection, the `ownPlugins` table,
owner tags in hosts, Cloud's copy of the Version Log and Reach go. None was
released, so nothing is migrated.

## Considered Options

- **Keep Uploads to Cloud** (ADR 0038): rejected. Cloud had to store, serve
  and diff every Plugin, and a Plugin could be shared only by uploading it
  again. GitHub already hosts, tags and serves Releases.
- **Check tables in Cloud**: rejected. Each Computer holds its own data, so
  it is the one place that knows which Versions wrote to it.
- **Read the stored snapshots from the Plugin's database**: rejected. The
  CLI never reads Plugin data; the kept `tables.json` files say the same
  thing. Cloud no longer sees a
  Plugin's files.
- **Wipe or copy the data on a forced update**: rejected, as in ADR 0040.
  Renaming it aside costs nothing and leaves it to the User.

## Consequences

- The table check runs on each Computer, before the switch. A Computer
  that never ran the old Version has nothing to break.
- Setting aside stays the one time the CLI touches Plugin data without the
  User typing `remove --delete-data`, and the User asked for it.
- A Plugin's id on a Computer is its name again; there is no
  `<name>--<owner tag>`.
- Publishing a Plugin is tagging a GitHub Release. Connect hosts no Plugin
  files.
