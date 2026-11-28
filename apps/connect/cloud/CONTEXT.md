# Connect Cloud

The Cloud API and its data: where every Computer reports itself, and what decides which Plugins each one runs. The App's words are in [../CONTEXT.md](../CONTEXT.md).

## Language

**Computer**:
One running `ke-connect`, signed in as one User; two on one machine are two Computers. Its id belongs to the first User who reports it; another User reporting the same id is refused `ConnectionTaken`.
_Avoid_: Connection, machine, server, host, device, instance

**Heartbeat**:
The part of the Cloud API only `ke-connect` calls, at `/rpc/heartbeat`: a Report, and Remove. No browser calls it, so a call that names an Origin is refused 403. Every call carries the `ke-connect` version in the `ke-connect-version` header.
_Avoid_: poll, ping, health check

**Report**:
What a Heartbeat carries: the Computer's id, name, version, address, key and each Plugin's Status. It is answered with the Computer's Enabled Plugins, and with every one of the User's Computers that is not Removed, this one too: its Display Name or else its name, address, key, Last Seen, whether it is Reachable, its Enabled Plugins with what each Plugin Contract says it is about and whether it has an MCP, and their Statuses. `ke-connect` builds the Directory from it.
_Avoid_: update, status message

**Catalog**:
Every Plugin Connect Cloud offers, each with its latest Release and whether it is enabled by default. The deploy builds it from each Plugin's `releases.json`.
_Avoid_: registry, manifest, store

**Enabled Plugin**:
A Plugin a Computer runs: every Catalog Plugin enabled by default, plus those its User enabled, minus those its User disabled, each at its Catalog Release. A choice for a Plugin no longer in the Catalog is ignored.
_Avoid_: installed, active, wanted

**Release**:
One build of a Plugin, named by the sha256 of its file, and the URL its Release File is read at.
_Avoid_: version, build, deploy

**Release File**:
A Release's one file, kept in R2 as `releases/<name>/<sha256>.mjs`, served to anyone at the same path and never changed.
_Avoid_: artifact, bundle, CDN

**Minimum Connect**:
The oldest `ke-connect` Connect Cloud answers. A Heartbeat below it, or naming no version, is answered 426 and one line of plain text, before it is read. The App sees such a Computer as outdated.
_Avoid_: required version, compatibility range

**Removed**:
A Computer its User removed. It stays removed: a Report of its id, or of any Computer signed in with the same Sign-in, is refused `ConnectionRemoved`. It is never listed.
_Avoid_: forgotten, deleted, archived

**Display Name**:
The name a User gives a Computer in the App, trimmed, none when blank. A Report never changes it.
_Avoid_: label, alias, nickname

**Last Seen**:
When a Computer last sent a Report, by Connect Cloud's clock.
_Avoid_: last active, updated at, online

**Reachable**:
A Computer with an address, Last Seen within the last 45 seconds by Connect Cloud's clock: the same rule the App uses to show a Computer online, `isOnline` and `ONLINE_WITHIN` from `@kestack/connect/heartbeat`.
_Avoid_: online, up, alive
