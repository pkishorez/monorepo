# Cloud

> This file describes Cloud as it is before the rebuild (ADRs 0041 to 0044). Where it differs, [../CONTEXT.md](../CONTEXT.md) wins.

The Cloud API and its data: where every Computer reports itself, and what decides which Plugins each one runs. The Hub's words are in [../CONTEXT.md](../CONTEXT.md).

## Language

**Computer**:
One running CLI, signed in as one User; two on one machine are two Computers. Its id belongs to the first User who reports it; another User reporting the same id is refused `ConnectionTaken`.
_Avoid_: Connection, machine, server, host, device, instance

**Heartbeat**:
The part of the Cloud API only the CLI calls, at `/rpc/heartbeat`. It carries the Computer's id, name, version, address, key and each Plugin's Status, kept with the Computer, or asks to Remove it. No browser calls it, so a call that names an Origin is refused 403. Every call carries the CLI's version in the `ke-connect-version` header. It is answered with the Plugins the Computer runs, each with its Runner, whether it runs, and its Version with the Minimum CLI it needs, and with every one of the User's Computers that is not Removed, this one too: its Display Name or else its name, address, key, Last Seen, whether it is Reachable, and its Plugins with what their Version Log says each is about, whether it has an MCP, and its Status. The CLI builds the Directory from it.
_Avoid_: Report, poll, ping, health check

**Cloud API**:
Being replaced by the You line, the Heartbeat and the Plugin door. See [../CONTEXT.md](../CONTEXT.md).

**Collection**:
Retired: each User has a Plugin list. See [../CONTEXT.md](../CONTEXT.md).

**Official**:
Every Plugin Connect itself offers, each with its latest Version and whether it is on by default, and its title, what it uses and its files. The deploy builds it from each Plugin's Version Log, `versions.json`, read through the `VersionLog` Schema, into the Worker's `CATALOG`; Cloud imports no Plugin's code to learn what it is.
_Avoid_: Catalog, manifest, built-in

**Yours**:
Retired: a User adds a Source to their Plugin list. See [../CONTEXT.md](../CONTEXT.md).

**Owner tag**:
Retired: a Plugin door is `<plugin>-plugin.<zone>`. See [../CONTEXT.md](../CONTEXT.md).

**On**:
A Plugin a Computer runs, with its Runner, Process or Docker, and whether it runs or is stopped, at its Version in the Collection. A Plugin runs at most once on a Computer. Every Plugin of the Collection on by default, each of Yours too, is on every Computer unless its User turned it off there; the User turns the rest on and off in the Hub. A Plugin no longer in the Collection is ignored.
_Avoid_: Instance, Enabled Plugin, installed, active, wanted

**Version**:
One build of a Plugin, named by the sha256 of its `plugin.json`, with the URL it is read from, Cloud's own origin for an Official Plugin and `<origin>/own/<owner tag>` for one of Yours, the Minimum CLI it needs, and whether it is fresh: forced past the table check, so each Computer sets the Plugin's database aside before it first runs it.
_Avoid_: Release, Package, build, deploy

**Versions bucket**:
Retired: Plugins are GitHub Releases, and Cloud keeps no Plugin files. See [../CONTEXT.md](../CONTEXT.md).

**Minimum CLI**:
The oldest CLI Cloud answers. A Heartbeat below it, or naming no version, is answered 426 and one line of plain text, before it is read. The Hub sees such a Computer as outdated. Apart from a Version's own Minimum CLI, which keeps only that Plugin from running.
_Avoid_: Minimum Connect, required version, compatibility range

**Removed**:
A Computer its User removed. It stays removed: a Heartbeat of its id, or of any Computer signed in with the same Sign-in, is refused `ConnectionRemoved`. It is never listed.
_Avoid_: forgotten, deleted, archived

**Display Name**:
The name a User gives a Computer in the Hub, trimmed, none when blank. A Heartbeat never changes it.
_Avoid_: label, alias, nickname

**Last Seen**:
When a Computer last sent a Heartbeat, by Cloud's clock.
_Avoid_: last active, updated at, online

**Reachable**:
A Computer with an address, Last Seen within the last 45 seconds by Cloud's clock: the same rule the Hub uses to show a Computer online, `isOnline` and `ONLINE_WITHIN` from `@kestack/connect-protocol/heartbeat`.
_Avoid_: online, up, alive
