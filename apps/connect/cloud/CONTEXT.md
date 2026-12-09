# Connect Cloud

The Cloud API and its data: where every Computer reports itself, and what decides which Instances each one runs. The App's words are in [../CONTEXT.md](../CONTEXT.md).

## Language

**Computer**:
One running `ke-connect`, signed in as one User; two on one machine are two Computers. Its id belongs to the first User who reports it; another User reporting the same id is refused `ConnectionTaken`. It keeps the names of its Local Plugins the User Trusted, which only the App's `Trust` call sets; a Report never names them.
_Avoid_: Connection, machine, server, host, device, instance

**Heartbeat**:
The part of the Cloud API only `ke-connect` calls, at `/rpc/heartbeat`: a Report, and Remove. No browser calls it, so a call that names an Origin is refused 403. Every call carries the `ke-connect` version in the `ke-connect-version` header.
_Avoid_: poll, ping, health check

**Report**:
What a Heartbeat carries: the Computer's id, name, version, address, key, each Instance's Status, and each Local Plugin it runs with its title, what it is about, its hash, what it uses and its files, kept with the Computer. It is answered with the Computer's Instances, each with its Runner, whether it runs, and its Plugin's Release with its `minConnect`, and with every one of the User's Computers that is not Removed, this one too: its Display Name or else its name, address, key, Last Seen, whether it is Reachable, its Instances with what their Release Log says the Plugin is about and whether it has an MCP, and their Statuses. `ke-connect` builds the Directory from it.
_Avoid_: update, status message

**Reach API**:
The one call a Plugin's page makes to Connect Cloud, at `/rpc/reach`, signed in as the App is: where its Package is, and every Computer it may reach, each with a Plugin key, the HMAC of the Plugin's name under the Computer's Key, and the Instances of the Plugins it may reach. Its caller is the page's origin, `[<stage>-]<plugin>[--<computer tag>]-plugin.<zone>`, which must be of this Connect's own stage and zone, or it is refused. An official Plugin's Package is the Catalog's, in the Cloud registry, over every Computer; a Local Plugin's is on its own Computer's tunnel, read with the Plugin key, and that Computer is the only one.
_Avoid_: page API, bootstrap

**Catalog**:
Every Plugin Connect Cloud offers, each with its latest Release and whether it is enabled by default, and its title, what it uses and its files from its Package. The deploy builds it from each Plugin's Release Log, `releases.json`, read through the `ReleaseLog` Schema; Connect Cloud imports no Plugin's code to learn what it is.
_Avoid_: manifest, store

**Instance**:
One Plugin a Computer runs under a name, with its Runner, Process or Docker, and whether it runs or is stopped, each at its Plugin's Catalog Release. Every Catalog Plugin enabled by default has its Instance `default` on every Computer unless its User deleted it; the User adds and deletes the rest in the App. A name is unique within its Plugin on its Computer. An Instance of a Plugin no longer in the Catalog is ignored.
_Avoid_: Enabled Plugin, installed, active, wanted

**Release**:
One Package of a Plugin, named by the sha256 of its `plugin.json`, the URL of the registry it is read from, Connect Cloud's own origin, and its `minConnect`, the oldest `ke-connect` that can run it.
_Avoid_: version, build, deploy

**Cloud registry**:
Every official Plugin's Package, kept in R2 as `packages/<sha256>/<file>` with an `index.json` of their Listings, and served to anyone at `/registry/packages/<sha256>/<file>` and `/registry/rpc`, never changed. The deploy publishes each Plugin's latest Release and keeps only its latest and previous.
_Avoid_: artifact, bundle, CDN

**Minimum Connect**:
The oldest `ke-connect` Connect Cloud answers. A Heartbeat below it, or naming no version, is answered 426 and one line of plain text, before it is read. The App sees such a Computer as outdated. Apart from a Release's `minConnect`, which keeps only that Plugin from running.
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
