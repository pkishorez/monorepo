# Cloud

The Cloud API and its data: where every Computer reports itself, and what decides which Plugins each one runs. The Hub's words are in [../CONTEXT.md](../CONTEXT.md).

## Language

**Computer**:
One running CLI, signed in as one User; two on one machine are two Computers. Its id belongs to the first User who reports it; another User reporting the same id is refused `ConnectionTaken`.
_Avoid_: Connection, machine, server, host, device, instance

**Heartbeat**:
The part of the Cloud API only the CLI calls, at `/rpc/heartbeat`. It carries the Computer's id, name, version, address, key and each Plugin's Status, kept with the Computer, or asks to Remove it. No browser calls it, so a call that names an Origin is refused 403. Every call carries the CLI's version in the `ke-connect-version` header. It is answered with the Plugins the Computer runs, each with its Runner, whether it runs, and its Version with the Minimum CLI it needs, and with every one of the User's Computers that is not Removed, this one too: its Display Name or else its name, address, key, Last Seen, whether it is Reachable, and its Plugins with what their Version Log says each is about, whether it has an MCP, and its Status. The CLI builds the Directory from it.
_Avoid_: Report, poll, ping, health check

**Cloud API**:
Everything Cloud answers under `/rpc`: the Heartbeat; the Upload API at `/rpc/upload`, which only the CLI calls, like the Heartbeat with no Origin and its version header, to Upload one of Yours, list Yours and delete one; the Hub's calls at `/rpc/app`, which turn Plugins on and off, stop and start them, rename and remove Computers, list the Collection and delete one of Yours; and a Plugin UI's one call at `/rpc/reach`. That call, signed in as the Hub is, answers where the Plugin's Version is and every Computer it may reach, each with a Plugin key, the HMAC of the Plugin id under the Computer's Key, and the Plugins it may reach there. Its caller is the Plugin UI's origin, `[<stage>-]<plugin>-plugin.<zone>` for an Official Plugin and `[<stage>-]<plugin>--<owner tag>-plugin.<zone>` for one of Yours, which must be of this Connect's own stage and zone, or it is refused. A tagged origin is answered only for the User whose Owner tag it carries; anyone else is refused `NotAPage`. A Plugin UI's origin, tagged or not, may never make the Hub's calls.
_Avoid_: Reach API, App API, backend

**Collection**:
What one User's Computers may run: every Official Plugin, and Yours. Cloud works it out for each call: the Official Plugins by name, then each of Yours at its latest Version, on by default, by its Plugin id, `<name>--<owner tag>`. One of Yours and an Official Plugin of the same name are two Plugins, each with its own data.
_Avoid_: Catalog, Library, registry, store

**Official**:
Every Plugin Connect itself offers, each with its latest Version and whether it is on by default, and its title, what it uses and its files. The deploy builds it from each Plugin's Version Log, `versions.json`, read through the `VersionLog` Schema, into the Worker's `CATALOG`; Cloud imports no Plugin's code to learn what it is.
_Avoid_: Catalog, manifest, built-in

**Yours**:
The Plugins one User Uploaded, kept per User and name in the `ownPlugins` table, with their latest and previous Version: its hash, title, about, MCP, Minimum CLI, what it uses, its files, its table snapshots, whether it is fresh, and when it was Uploaded; and every table snapshot any Version stored since the last fresh one, kept even when the Plugin is deleted. An Upload is refused `UploadRefused` with why when its files are not a Plugin or weigh more than 10 MB, its name cannot name a Plugin UI or is longer than 51 characters, it takes an Official Plugin's name, or its tables break what an earlier Version stored. Cloud diffs each table in its `tables.json` against each stored snapshot of that table with std-toolkit's snapshot diff; a breaking or unverifiable change refuses it, naming the table, the entity and the change, unless the Upload is forced. A forced Version that breaks is kept fresh, and its snapshots start the list afresh. A Version with no `tables.json` has no tables to check. Deleting one stops it on every Computer and removes its files; its record stays, marked deleted, and its data stays on each Computer. Uploading it again brings it back.
_Avoid_: custom, private, user, third-party Plugins

**Owner tag**:
The first 10 hex digits of the sha256 of a User's id, `ownerTag` from `@kestack/connect-plugin/page`. It names where Yours are kept and served, and the host of a Plugin UI of Yours, without saying who the User is.
_Avoid_: user id, namespace

**On**:
A Plugin a Computer runs, with its Runner, Process or Docker, and whether it runs or is stopped, at its Version in the Collection. A Plugin runs at most once on a Computer. Every Plugin of the Collection on by default, each of Yours too, is on every Computer unless its User turned it off there; the User turns the rest on and off in the Hub. A Plugin no longer in the Collection is ignored.
_Avoid_: Instance, Enabled Plugin, installed, active, wanted

**Version**:
One build of a Plugin, named by the sha256 of its `plugin.json`, with the URL it is read from, Cloud's own origin for an Official Plugin and `<origin>/own/<owner tag>` for one of Yours, the Minimum CLI it needs, and whether it is fresh: forced past the table check, so each Computer sets the Plugin's database aside before it first runs it.
_Avoid_: Release, Package, build, deploy

**Versions bucket**:
Every Official Plugin's Versions, kept in R2 as `packages/<sha256>/<file>`, and served to anyone at `/registry/packages/<sha256>/<file>`, never changed. The deploy publishes each Plugin's latest Version and keeps only its latest and previous. Yours are kept in the same bucket as `own/<owner tag>/<sha256>/<file>`, served at `/own/<owner tag>/registry/packages/<sha256>/<file>`, which the deploy never prunes. Anyone who knows a Version's hash can read its files, as with an Official one.
_Avoid_: Packages, artifact, bundle, CDN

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
A Computer with an address, Last Seen within the last 45 seconds by Cloud's clock: the same rule the Hub uses to show a Computer online, `isOnline` and `ONLINE_WITHIN` from `@kestack/connect/heartbeat`.
_Avoid_: online, up, alive
