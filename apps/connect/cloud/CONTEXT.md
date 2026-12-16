# Cloud

One Worker, `src/`, on the Hub's one origin: the You line (`rpc/` for the Hub's API, `http/` for a Plugin's calls, Bundle and file links, the Live line and the agents line), the Heartbeat (`rpc/`), the one MCP (`mcp/`), what they share (`services/`: the store, the forwarder, the signer) and their data in D1 (`db/`). Only it knows each Computer's Tunnel. A Plugin UI never calls it: the Hub calls it for the Plugin it frames (ADR 0067). The Hub, Cloud's screens, is its own package, with its words in [../hub/CONTEXT.md](../hub/CONTEXT.md). Its other words are in [../CONTEXT.md](../CONTEXT.md).

## Language

**Computer**:
One running CLI, signed in as one User; two on one machine are two Computers. Its id belongs to the first User who reports it; another User reporting the same id is refused `ConnectionTaken`.
_Avoid_: Connection, machine, server, host, device, instance

**Heartbeat**:
The part of Cloud only the CLI calls, at `/rpc/heartbeat`. It carries the Computer's id, name, kind (`mac`, `linux` or `windows`, none from an older CLI), version, Tunnel URL, Key, and for each Plugin its Status, Version, title, `reach` and the newer Version it did not take and why, all kept with the Computer (`connections` v10), or asks to Remove it. A call that names an Origin is refused 403, and one whose `ke-connect-contracts` names no Generations, or another Heartbeat Generation, is answered 426. Its answer (v6) is the Plugins the Computer runs: each with its Source, whether it is official, on and runs, its Runner, and a Credential.
_Avoid_: Report, poll, ping, health check

**Live line**:
A Computer's `/plugins/<plugin>/live`, forwarded and left open: `/p/<plugin>/c/<computer>/live` for one Plugin, and `/rpc/live/<computer>`, which tells of every Plugin; the Hub's only. A CLI too old for it is answered 409 `ComputerTooOld` (ADR 0058).
_Avoid_: event stream, socket

**Hub agents line**:
A Computer's `AgentsApi` and `ChatsApi`, reached by the Hub at `/rpc/agents/<computer>` and `/rpc/chats/<computer>` (a trailing slash is fine), the Hub's only, signed and forwarded to `/plugins/connect/agents` and `/plugins/connect/chats` with the answer streamed through. Into each `Start`, `Send` and `Respond` the Worker mints a Chat credential, signed with that Computer's Key, naming the User, that Computer, the Plugin and the Target: `Start`'s own `target`, or the `connect-target` header of the call; a Target not the User's is refused 403 `TargetNotYours`, and a credential the caller sent is dropped. A CLI that answers 401 or 404 is too old: 409 `ComputerTooOld`.
_Avoid_: agents proxy

**Order**:
The User's order of their Computers, `rank` on each Computer (`connections` v12), set by `Reorder`; the Listing lists ranked Computers first, the rest after. The first Computer's top Model starts every new Chat. Cloud keeps no other agent setting.
_Avoid_: sort, priority

**Nudge**:
The signed `POST /plugins/connect/report` Cloud sends the Computers a change in the Plugin list or a run is for, so each sends a Heartbeat now. Waits at most two seconds and fails silently.
_Avoid_: push, ping

**Plugin route**:
What Cloud serves for one Plugin, all under `/p/<plugin>/` on the Hub's origin, for the Hub only: its own origin, or the Hub inside Connect's apps by its bearer, never a cookie, with CORS. `/p/<plugin>/c/<computer>/<rest>`: signed in, `mayCall` with the You caller, to a Computer of yours with the Plugin on, signed with the Computer Key and streamed both ways to `/plugins/<plugin>/<rest>` on its Tunnel, ranges kept and cookies never forwarded; a path that leaves its Plugin or its Computer is 404. `/p/<plugin>/bundle.json`: the Plugin UI's Bundle from the online Computer with the newest Version, each file by its own name at `/p/<plugin>/<file>` beside it. `/p/<plugin>/link` and `/p/<plugin>/file/<token>`: a File link, signed for a day, and the one File it opens. There is no Plugin subdomain, page, manifest or Tidy page any more (ADR 0067).
_Avoid_: Plugin door, page server, Reach, proxy

**Bundle**:
A Plugin UI as data: its name, Version, entry and files, each with its sha256 and size. The Hub on the web builds the frame's page from it; a native Shell installs it as a Local page. Its entry is the Computer's own `index.html` when its CLI builds one, else `ui.mjs`.
_Avoid_: shell, door page

**MCP**:
Streamable HTTP, POST only, at `/mcp`: every Plugin's tools, named `<plugin>__<tool>`. The caller sends `Authorization: Bearer` with a Credential, which is that Plugin, a Chat credential, which is a Chat that may call only its Plugin on its Target (ADR 0063), or the Bot when it is the official `bot` and the Computer that signed it reports its `reach` as `all`; it asks `mayCall` with door `mcp` and shows only the Plugins the caller may call, never Bot itself. A request with an Origin is refused 403 `BrowserRefused`, and it sends no CORS headers. Every tool gets a `computer` argument, the id of one of the User's Computers the Plugin is on, required with more than one, and a `computers` tool lists them. Without `computer` a call goes to the only online one. The Worker strips `computer` and forwards the call to `/plugins/<plugin>/mcp` as one sessionless POST, MCP `2026-07-28`, each request carrying its own metadata, and streams the answer through untouched. It rewrites only `tools/list`, read from JSON or server-sent events, and gives a tool from a Plugin built before Risk its `_meta['connect/risk']` from its hints (ADR 0065). An unknown or offline Computer is a tool error. The Worker answers `initialize` itself (tools only, no list changes),; `tools/list` asks every Plugin with an online Computer at once, waiting five seconds for each. Nothing is kept between requests. The client never gets a session id (ADRs 0045, 0051).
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
One build of a Plugin, named by its Release's version, or `local-<hash>` when a Computer built it from a folder. The Computer reports which it runs; a Bundle is the UI of the newest one online.
_Avoid_: Release, Package, build, deploy

**Outdated**:
A CLI Cloud refuses: its Heartbeat names no contract Generations in `ke-connect-contracts`, or another Heartbeat Generation than Cloud's. It is answered 426 and one line telling the User to run `npm i -g @kestack/connect@latest`, before it is read. The Hub sees such a Computer as outdated.
_Avoid_: Minimum CLI, required version, compatibility range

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
A Computer with an address, Last Seen within the last 11 minutes by Cloud's clock: the rule `isOnline` from `@kestack/connect-cloud-contract/heartbeat`. One that lost power may be reachable and not answer; a page knows better from its Live line.
_Avoid_: online, up, alive
