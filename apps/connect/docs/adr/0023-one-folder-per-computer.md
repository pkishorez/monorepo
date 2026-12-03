# One folder per Computer, each Instance a folder inside it

> **Status:** partly replaced by [ADR 0033](./0033-a-plugin-ships-as-a-package-from-one-of-two-registries.md). The cache holds
> Packages, `~/.cache/kestack/connect/packages/<hash>/`, pruned once unused
> for a day, and a Computer's folder gains `registry/`, its Computer
> registry. One folder per Computer stands.

Everything of one Computer lives in one folder, and every Instance in one
folder inside it:

```
~/.local/share/kestack/connect/<computer>/
├─ ke-connect.db
├─ backups/
├─ connect.log
└─ plugins/
   └─ <plugin>/
      └─ <instance>/
         ├─ data/          PLUGIN_DATA, mounted at /data under Docker
         └─ plugin.log

~/.cache/kestack/connect/releases/<sha256>.mjs
<runtime folder>/<id>/connect.sock, computer.sock
```

Two things stay apart. Downloaded Releases go in the cache, shared by every
Computer on the machine and safe to delete. The control socket, which
`ke-connect stop` uses, and the Computer API's socket, which the tunnel's
router passes `/rpc` to, stay in a short runtime folder, since a socket's
path may be no longer than about 104 bytes. They are the only sockets left:
no Instance has one
([ADR 0020](./0020-a-plugin-is-a-server-on-the-address-it-is-given.md)).

This replaces the split across `share/`, `state/` and `cache/`, each with
its own `connect/connections/<computer>/`, and a data, state and cache
folder for every Plugin. Under `pnpm -F connect dev:real` and `dev:pr` the
same tree lives in `.dev/`, so nothing carries over.

## Considered Options

- **The XDG split, as before**: rejected. One Computer's files were in
  three trees, each Plugin's in three folders, and to find, back up or
  delete one meant knowing all of them.
- **The cache inside the Computer's folder too**: rejected. Two Computers
  on one machine would download one Release twice, and a cache is meant to
  be deletable whole.
