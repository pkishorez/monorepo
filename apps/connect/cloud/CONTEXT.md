# Cloud

One Worker, `src/worker/`: the You line (`api/`, the Hub's calls), the Heartbeat (`api/`), every Plugin door (`door/`), and their data in D1 (`db/`). Only it knows each Computer's Tunnel. MCP lives in `door/mcp/`, a child of the door, because it is the door's way to Computers too: the door hands it the forward, and the Worker routes `connect.<zone>/mcp` to it. The Hub, `src/hub/`, is Cloud's screens: Computers, a tab per Plugin and Settings, laid out in [DESIGN.md](DESIGN.md). Its other words are in [../CONTEXT.md](../CONTEXT.md).

## Language

**App**:
What the Hub's screens call a Plugin, for the User. Code, the CLI and these docs say Plugin.
_Avoid_: Plugin (on screen), extension

**Back**:
The `?back=<url>` a signed-out Plugin door sends the User to the Hub with. Once signed in, the Hub goes there only when it is a Plugin door of the Hub's own zone and stage, same scheme and port, with no user or password; anything else is ignored, never followed.
_Avoid_: redirect, return URL, next

**Computer**:
One running CLI, signed in as one User; two on one machine are two Computers. Its id belongs to the first User who reports it; another User reporting the same id is refused `ConnectionTaken`.
_Avoid_: Connection, machine, server, host, device, instance

**Heartbeat**:
The part of Cloud only the CLI calls, at `/rpc/heartbeat`. It carries the Computer's id, name, kind (`mac`, `linux` or `windows`, none from an older CLI), version, Tunnel URL, Key, and for each Plugin its Status, Version, title, `reach` and the newer Version it did not take and why, all kept with the Computer (`connections` v10), or asks to Remove it. A call that names an Origin is refused 403, and one without the CLI's version in `ke-connect-version` is answered 426. Its answer (v6) is the Plugins the Computer runs: each with its Source, whether it is official, on and runs, its Runner, and a Credential.
_Avoid_: Report, poll, ping, health check

**Live line**:
A Computer's `/plugins/<plugin>/live`, forwarded and left open: `/c/<computer>/live` on a Plugin door, and `/rpc/live/<computer>` for the Hub, from its own origin only, which tells of every Plugin. A CLI too old for it is answered 409 `ComputerTooOld` (ADR 0058).
_Avoid_: event stream, socket

**Hub agents line**:
A Computer's `AgentsApi` and `ChatsApi`, reached by the Hub at `/rpc/agents/<computer>` and `/rpc/chats/<computer>` (a trailing slash is fine), from its own origin only, signed and forwarded to `/plugins/connect/agents` and `/plugins/connect/chats` with the answer streamed through. Into each `Start`, `Send` and `Respond` the Worker mints a Chat credential, signed with that Computer's Key, naming the User, that Computer, the Plugin and the Target: `Start`'s own `target`, or the `connect-target` header of the call; a Target not the User's is refused 403 `TargetNotYours`, and a credential the caller sent is dropped. A CLI that answers 401 or 404 is too old: 409 `ComputerTooOld`.
_Avoid_: agents proxy

**Order**:
The User's order of their Computers, `rank` on each Computer (`connections` v12), set by `Reorder`; the Listing lists ranked Computers first, the rest after. The first Computer's top Model starts every new Chat. Cloud keeps no other agent setting.
_Avoid_: sort, priority

**Nudge**:
The signed `POST /plugins/connect/report` Cloud sends the Computers a change in the Plugin list or a run is for, so each sends a Heartbeat now. Waits at most two seconds and fails silently.
_Avoid_: push, ping

**Plugin door**:
`<plugin>-plugin.<zone>`, or `<plugin>-plugin-<stage>.<zone>` on a PR or demo stage, served by the same Worker; a stage has one route, `*-plugin-<stage>.<zone>/*`, for every Plugin. It serves the Plugin's shell and service worker, its UI forwarded from the online Computer with the newest Version, `/computers` (each Computer the Plugin is on: `{ id, name, online, kind }`, kept as it is for published Plugin bundles), `/connect/computers` (`{ account, computers, ui }`, the Active Account's id beside the same list and the Version the door serves the UI of now, which each UI file also names in `x-connect-version`), the Tidy page at `/connect/tidy` (no Principal, no data, framed only by its Hub), the App manifest at `/connect/manifest.webmanifest` and the icons Cloud draws for it under `/connect/` (no Principal needed), and `/c/<computer>/<rest>`: from the Plugin's own origin only, signed in, to a Computer of yours with the Plugin on, signed with the Computer Key and streamed to `/plugins/<plugin>/<rest>` on its Tunnel. Cookies are never forwarded.
_Avoid_: page server, Reach, proxy

**MCP**:
Streamable HTTP, POST only, at `connect.<zone>/mcp`: every Plugin's tools, named `<plugin>__<tool>`. The caller sends `Authorization: Bearer` with a Credential, which is that Plugin, a Chat credential, which is a Chat that may call only its Plugin on its Target (ADR 0063), or the Bot when it is the official `bot` and the Computer that signed it reports its `reach` as `all`; it asks `mayCall` with door `mcp` and shows only the Plugins the caller may call, never Bot itself. A request with an Origin is refused 403 `BrowserRefused`, and it sends no CORS headers. Every tool gets a `computer` argument, the id of one of the User's Computers the Plugin is on, required with more than one, and a `computers` tool lists them. Without `computer` a call goes to the only online one. The Worker strips `computer` and forwards the call to `/plugins/<plugin>/mcp` as one sessionless POST, MCP `2026-07-28`, each request carrying its own metadata, and streams the answer through untouched. It rewrites only `tools/list`, read from JSON or server-sent events, and gives a tool from a Plugin built before Risk its `_meta['connect/risk']` from its hints (ADR 0065). An unknown or offline Computer is a tool error. The Worker answers `initialize` itself (tools only, no list changes),; `tools/list` asks every Plugin with an online Computer at once, waiting five seconds for each. Nothing is kept between requests. The client never gets a session id (ADRs 0045, 0051).
_Avoid_: MCP proxy, Reach

**Plugin list**:
Each User's Plugins, one D1 row per name: its Source, whether it is official, and the Computers it is turned off on. Only the Plugins the User installed or added are on it, so a new User's list is empty (ADR 0046). An address is refused the name of an app on the Release list and any `local-` name; a folder is taken only under a `local-` name. A row off on every Computer the User has is removed.
_Avoid_: Collection, Yours, Catalog

**Official**:
Whether a Plugin was installed from the Release list: its Source is `Official`. Cloud works it out from the Source each time, `isOfficial`, and never reads the stored field. Only the official `bot` may be the Bot (ADR 0051).

**Release list**:
The official apps one stage of Cloud was deployed with: for each its name, title, about, note, build time and where it comes from, an archive (its URL and hash) or, on a dev machine, a folder. The build reads it from the file `CONNECT_RELEASES` names; `vite dev` without one lists each folder of `plugins/`. `Releases` shows it to the Hub, `Install` puts one app on one Computer, and each Heartbeat answer names the real place of an `Official` Source. An archive may be the Worker's own file under `/releases/`, which the Hub neither lists in its bundle nor caches.
_Avoid_: catalog, store, registry
_Avoid_: Catalog, manifest, built-in

**Credential**:
What the Heartbeat hands a Computer for each Plugin it runs: the User, Computer, Plugin and time, signed with the Computer Key, good for ten minutes and refreshed by every Heartbeat.
_Avoid_: token, plugin key

**On**:
A Plugin on the Plugin list that a Computer runs, with its Runner, Process or Docker, and whether it runs or is stopped. It is on every Computer unless it is off there: a Computer starts with every Plugin of the list off, an installed app is on only where it was installed, and so is an app a Computer added for itself.
_Avoid_: Instance, Enabled Plugin, installed, active, wanted

**Version**:
One build of a Plugin, named by its Release's version, or `local-<hash>` when a Computer built it from a folder. The Computer reports which it runs; the door serves the UI of the newest one online.
_Avoid_: Release, Package, build, deploy

**Minimum CLI**:
The oldest CLI Cloud answers. A Heartbeat below it, or naming no version, is answered 426 and one line of plain text, before it is read. The Hub sees such a Computer as outdated.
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
A Computer with an address, Last Seen within the last 11 minutes by Cloud's clock: the rule `isOnline` from `@kestack/connect-protocol/heartbeat`. One that lost power may be reachable and not answer; a page knows better from its Live line.
_Avoid_: online, up, alive

**Listing**:
What the Hub keeps of one account in this browser, a Replica under `connect:replica`: its Computers, each with the apps on it and the Version each runs, its Plugin list with where each Plugin is from, and the tab it last left open. It is fetched only for the Active Account while it is verified and the browser is online; otherwise the Hub shows the last one kept, under the stale banner. The Device deletes an account's Listing once that account is no longer signed in here.
_Avoid_: cache, snapshot

**Known door**:
A Plugin door an account opened from this Hub, kept in `connect:doors` with the Plans it is still owed. The Hub sends a door a Plan only from a fresh Listing, never offline, and names in it only the accounts that opened that door. A door told to keep no account is forgotten.
_Avoid_: visited plugin, door list

**Installed page**:
On the phone, a Plugin UI the Hub had the phone app download before it frames
it, one per Plugin: its Version and when it was installed. A Plugin tab shows
"Downloading" until it is there, and installs the next Version by itself when
a Computer takes one. At most three Plugin frames stay mounted.
_Avoid_: cached page, offline copy

**Kept on this device**:
What the Hub keeps in this browser, measured for Settings' Device tab: `connect:device` (who is signed in, and the last), `connect:doors` (the Known doors) and each account's Listing, beside the browser's estimate and whether it keeps them for good. Clearing it deletes every Listing and reloads; `connect:device` and `connect:doors` stay, so a later sign-out still tidies each app. Each app's own data is cleared from its own About.
_Avoid_: cache size, quota
