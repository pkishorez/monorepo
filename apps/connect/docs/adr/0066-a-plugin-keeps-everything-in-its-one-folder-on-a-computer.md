# A Plugin keeps everything in its one folder on a Computer

> Replaces [ADR 0062](./0062-official-apps-ship-with-the-deploy-in-a-release-list.md)
> in part: the option put off there, built files beside the Plugin's data in
> one folder per app, is taken, with the data kept apart in `data/`.

A Plugin's running Release sat in the cache, its data in one folder, and
its Chats would have needed a third place. Finding, removing or backing up
one app meant knowing all of them.

**One folder, nested.**

```
<computer>/plugins/<plugin>/
├── package/   the running Release: plugin.json, server.mjs, ui.mjs, ui.css,
│              tables.json, skill.md, assets/
├── data/      Plugin data: plugin.db, files/   (the CLI never touches it)
├── agent/     the CLI's for this Plugin: learnings.md, chats.db
├── tables/    the tables.json of every Version it ran
├── source/    kept for source files
└── plugin.log
```

**Each part has one owner.** `data/` is the Plugin's, as before. `package/`
and `tables/` are the CLI's record of what runs. `agent/` is the CLI's for
the Plugin's Chats and Learnings. The cache keeps only downloaded archives
and the Version being checked, which moves into `package/` once it is
taken.

## Considered Options

- **Keep the Release in the cache**: rejected. A cleared cache stopped an
  app from starting offline, and the folder no longer told the whole story.
- **Chats in `ke-connect.db`**: rejected. Removing an app would leave its
  Chats behind in a shared database, and a Chat's tables would change with
  every CLI.

## Consequences

- Removing an app keeps `data/`, as before, and `agent/`, so its Chats and
  Learnings come back with it.
- `data/` is already where Plugin data lives, so no Plugin data moves.
