# CLI

> Where this differs from [../CONTEXT.md](../CONTEXT.md), that file wins.

How a Computer is connected so its User can reach it from anywhere: the CLI, run as `ke-connect`, signs in, opens a Tunnel, sends its Heartbeat to Cloud, and runs the Plugins Cloud lists for it from their Releases. Cloud's own words are in [../cloud/CONTEXT.md](../cloud/CONTEXT.md).

## The story

1. `ke-connect` takes the **control socket**, so one name runs once on a computer, and opens `ke-connect.db`.
2. **Cli · SigningIn.** It uses the saved Sign-in, or signs in with a device code the first time.
3. **Cli · SignedIn.** The **Tunnel** opens the local port, holds the **Key**, and starts the Cloudflare tunnel to the port.
4. The **Heartbeat** sends the **Address**, the Computer's kind and each Plugin's Release, title, reach, Status and update line to Cloud, which answers with the **Plugins** this Computer runs: each one's source, Runner, whether it is on and running, and its **Credential**.
5. Before any Plugin runs, the **Data move** lifts each Plugin's old `default` folder up into the Plugin's own folder.
6. For each running Plugin, the CLI finds its newest **Release** and runs the **Table check**. A Release that would break the stored data is not taken unless the User forced it; then the data is **set aside**.
7. One **Plugin Server** runs per Plugin, from its Release, started by its **Runner** as a process or in Docker. It sets its Status and asks for its newest Credential on the **Host API**.
8. On the Tunnel, every call but `/health` must carry the Worker's **Forward signature**. `/plugins/<plugin>/ui/*` is served from the Release; `/plugins/<plugin>/rpc`, `/mcp` and `/files/*` go to the Plugin Server.
9. Signed out, everything below Sign-in stops and the CLI signs in again. Removed, Outdated or stopped, the Cli is **Stopped** and `ke-connect` ends.

## The tree

```
Cli                                              (root)
├── in every State
│   └── worker control                           answers `status` and `stop` on the control socket
│       └── sends StopRequested                  → Stopped{Requested}
├── SigningIn { who | null }
│   └── worker signIn                            the saved Sign-in, else a device code; claims the Computer
│       ├── sends SignedIn { who }               → SignedIn
│       └── sends SignInFailed { reason }        → Stopped{Failed}
├── SignedIn { who }
│   ├── worker heartbeat                         a Heartbeat every 5 minutes, at once on a new Address, a change in what it reports, or Report Now, and within 15s of one not sent; a last one with no Address when it ends
│   │   ├── sends PluginsListed { plugins }      stays; what Cloud lists, handed to Plugins as a Prop
│   │   ├── sends SignedOut                      → SigningIn{who}
│   │   ├── sends ConnectionRemoved              → Stopped{Removed}
│   │   └── sends CliOutdated { line }           → Stopped{Outdated}
│   ├── child Tunnel                             gets the routes, what is reported of each Plugin and the Computer's id as Props
│   │   ├── emits TunnelAddressChanged           stays; the Heartbeat is sent at once
│   │   ├── emits ReportAsked                    stays; the Heartbeat is sent at once
│   │   └── emits TunnelFailed { reason }        → Stopped{Failed}
│   └── child Plugins                            gets what Cloud lists as a Prop
│       ├── emits Changed { plugins, routes }    stays; plugins sent in the next Heartbeat, routes handed to the Tunnel
│       └── emits ReportRequested                stays; the Heartbeat is sent at once
└── Stopped { why }                              Requested | Removed | Outdated{line} | Failed{reason}

Plugins                                          one State; every Plugin this Computer runs
├── worker listed                                sends PluginsListed when the Prop changes; only Plugins turned on are kept
├── worker release × running Plugin and source   every releasesEvery: the newest Release, the forced flag, the Table check, its Setup checks if it is new here, and the Release it ran last if the new one is held
│   ├── sends ReleaseFound                       taken, held with an update line, or taken fresh when forced
│   └── sends ReleaseFailed { why }              Failed, unless a Release is already taken
├── worker host                                  the Data move first, then answers the Host API on one port, knowing each Plugin by its token
│   ├── sends HostOpened { port }                no Plugin starts before it
│   └── sends StatusSet { key, status }          kept in said, handed to that Plugin child as a Prop
├── worker computer                              answers the Computer API on its own socket
│   ├── sends ReportRequested                    emits ReportRequested
│   └── sends RestartRequested { plugin }        a fresh Plugin child, its restarts one more
├── worker restartsAsked                         sends RestartsAsked when the Tunnel heard a restart: a fresh Plugin child, and its Release looked for again
└── child Plugin × plugin@version#restarts       for a running Plugin with a taken Release
    ├── emits Prepared { port, token }           kept in places, for the routes and the Host API
    └── emits StatusChanged { status }           kept in statuses
                                                 emits Changed whenever its Plugins, Releases, places or statuses move

Tunnel
├── in every State
│   ├── worker server                            the local port; refuses every call but /health without a Forward signature; keeps each Live line open
│   │   ├── sends RestartAsked { plugin }        emits RestartAsked
│   │   ├── sends ReportAsked                    emits ReportAsked
│   │   ├── sends PortOpened { port, key }       emits TunnelAddressChanged
│   │   └── sends PortFailed { reason }          emits TunnelFailed
│   ├── worker cloudflared                       one per opening, restarted by a new one
│   │   ├── sends TunnelUp { url }               → Active; emits TunnelAddressChanged
│   │   └── sends TunnelDown                     → SettingUp; opened again
│   ├── worker keyRotation                       a new Key every hour
│   │   └── sends KeyRotated { key }             the old Key is kept as previousKey; emits TunnelAddressChanged
│   └── worker keyGrace × previousKey            two minutes after a rotation
│       └── sends KeyGraceEnded { key }          previousKey = null: only the new Key is taken
├── SettingUp
└── Active { url, reachable }
    └── worker reachability                      calls its own /health through Cloudflare every minute
        ├── sends TunnelReachable                reachable = true
        └── sends TunnelUnreachable              reachable = false; the third in a row → SettingUp. Never reached yet: stays null, and the twentieth → SettingUp

Plugin
├── Preparing, Starting { line }, Ready
│   └── worker run, once the Host API listens    the Release is new enough, the Runner can run here, its Setup checks pass, begin (set aside if fresh, keep its tables), pick a port and a token, start, watch
│       ├── sends StartFailed { why }            → Failed: the CLI it needs, a Runner its Release does not allow, or why it could not begin
│       ├── sends SetupFailed { missing }        → Failed, setup: Docker is not available, or every message its Setup checks gave
│       ├── sends Prepared { port, token }       → Starting
│       ├── sends Exited { code, log }           → Crashed; the fourth in a row → Failed: `exited with <code>, 4 times in a row`
│       ├── sends TimedOut { log }               → Failed: not ready within 1 minute
│       └── sends StatusSet { status, log }      each time the said Prop changes:
│           ├── starting { line }                stays Starting, on the line the Plugin Server gave
│           ├── ready                            → Ready
│           └── failed { why }                   → Failed: the reason the Plugin Server gave
│                                                emits StatusChanged on every move
├── Crashed { why, log }                         reported as Starting; ten steady minutes forget earlier crashes
│   └── worker again                             after 1, 5, then 30 seconds
│       └── sends RestartDue                     → Preparing
└── Failed { why, log, setup }                   stays until a restart, from the Browser or over the Computer API, or a new Release is taken; its Plugin Server is stopped
    └── worker recheck, when setup               its Setup checks again, every minute
        ├── sends SetupFailed { missing }        Failed with what is missing now
        └── sends SetupPassed                    → Preparing
```

## The model

Each Actor's Model is what it is and how it runs, both fixed from its
Input, then the few facts its Messages change.

```text
Cli
├── connection                 what this Computer is
│   ├── name                   its name on this computer: main
│   ├── computerName           how the Hub lists it: Ada-MacBook
│   ├── cloud                  the Cloud it sends its Heartbeat to
│   ├── version                this CLI's, sent in each Heartbeat
│   └── kind                   mac, linux or windows
├── settings                   how it runs
│   ├── heartbeatEvery         between Heartbeats
│   ├── firstRetryAfter        the first wait before signing in again; it doubles each time
│   ├── releasesEvery          between looks for a Plugin's newest Release
│   ├── tunnel                 handed to the Tunnel as its Input
│   ├── home                   this Computer's one folder; each Plugin's is plugins/<plugin>/
│   └── computerSocket         where the Computer API answers
├── address                    the Tunnel's last URL and Key
├── runs                       the Plugins Cloud last listed, handed to Plugins
├── plugins                    what Plugins last emitted to report: each one's Release, title, reach, Status and update line
├── routes                     each Plugin's Release folder, and its port and token once prepared, handed to the Tunnel
├── reportsAsked               how many times the Computer API asked for a Heartbeat now
└── signIn                     when it last signed in, and how often Cloud refused it soon after

Plugins
├── home, computer, version    from the Cli: the Computer's folder and name, and the CLI's version
├── computerId, computerSocket this Computer's id, and where the Computer API answers
├── releasesEvery              between looks for each Plugin's newest Release
├── runs                       the Plugins turned on, plugin → its PluginRun
├── taken                      the Release each Plugin runs, and whether it starts fresh
├── updates                    why a newer Release is not taken, by plugin
├── unavailable                why a Plugin has no Release it can run, by plugin
├── statuses                   every Plugin child's Status, plugin → Status
├── restarts                   how many times the User restarted each Plugin, in its child's key; it starts at 0 on each Sign-in
├── restartsAsked              how many restarts the Browser had asked for by the last look at the Prop
├── hostPort                   the Host API's port, once it listens
├── places                     each running Plugin child's port and token, by its key
└── said                       the last Status each Plugin child's Plugin Server set on the Host API, by its key

Tunnel
├── settings
│   ├── port                   the local port; any free one when 0
│   ├── reachEvery             between calls to its own URL
│   └── rotateKeyEvery         between new Keys
├── listening                  the port open now
├── key                        the Key the Worker signs with now
├── previousKey                the Key before it, still taken for two minutes after a rotation
├── opening                    which cloudflared start this is
└── unreachable                failed reach checks in a row

Plugin
├── plugin, version, folder    the Release it runs and where it is kept
├── hostApi, tables, fresh     the Host API Generation the Release was built against, its tables.json, and whether to set the data aside first
├── checks                     whether the Release has Setup checks
├── runner                     how it runs; null where its Release cannot run as the User picked
├── computer, computerId
├── crashes                    how many times in a row it exited
├── home                       its folder, data folder and log file
├── props                      hostPort, for CONNECT_URL; said, what its Plugin Server last set; credential, its Credential at start
├── port                       where its Plugin Server listens, picked when it is prepared
├── token                      new on every start: how the Host API knows it, and what it checks on every call
└── readyAt                    when it last said it was ready
```

## The commands

`ke-connect` runs a Computer; the rest act and end. `src/commands/` holds them in three folders:

- `run/`: `ke-connect` itself, `stop`, `list`, and `forget`, which removes a Computer from Cloud and deletes its files but never its Plugins' data.
- `plugins/`: the User's Plugin list, through the Hub API with the Computer's saved Sign-in. `add <source>` and `remove <plugin>` edit it, and a folder added is an app of the User's own, named `local-<name>`, that only this Computer runs; `remove --delete-data` is the one command that deletes Plugin data, this Computer's `plugins/<plugin>/`, after asking, and never while the Computer runs. `plugins` shows the list and how each Plugin runs here. `update <plugin> --force` keeps the forced flag in `ke-connect.db` for the running Computer to use.
- `develop/`: `build [folder]` builds a Plugin's Package, and `check [folder]` runs its types, its tests, a build and the **Table check** against the last build, or else the newest Release its `package.json` `repository` names. `release [folder] -m <note>` logs a Plugin as it builds now in its `releases.json`, and `releases <plugins-folder>` builds every Plugin in a folder into the assets and the list a Cloud serves.

## Language

**Cli**:
The root Actor of the CLI: signed in, reachable through its Tunnel, running its Plugins.
_Avoid_: daemon, agent, server, Connect

**Live line**:
A `POST` to `/plugins/<plugin>/live`, answered for as long as the caller reads: what the CLI reports of that Plugin as one line of JSON, again on each change, and an empty line every 15 seconds. `/plugins/connect/live` tells of every Plugin. A `POST`, since a Quick Tunnel holds back the body of a `GET` (ADR 0058).
_Avoid_: event stream, subscription

**Computer**:
One running CLI, signed in as one User to one Cloud, with its own name on this machine, kept with its id in `ke-connect.db`. Two on one machine are two Computers.
_Avoid_: Connection, machine, device, host

**Sign-in**:
The saved proof of who the User is, in `ke-connect.db`, made by a device code and reused on every start.
_Avoid_: login, session, token

**Tunnel**:
The Cloudflare quick tunnel to the Computer's local port, and the Actor that holds the port, the Key and the tunnel.
_Avoid_: proxy, gateway

**Address**:
The Tunnel's URL and the current Key: how the Hub reaches the Computer. Its URL is null while the tunnel is setting up.
_Avoid_: endpoint, location

**Key**:
The Computer Key: the secret the Worker signs each forwarded call with. New on every start and every hour, and sent to Cloud in the Heartbeat; the one before it is still taken for two minutes after.
_Avoid_: token, password

**Forward signature**:
`ke-connect-forward: <time>.<signature>`, the HMAC-SHA256 under the Key of the call's method, Plugin, Computer, path and time, which the Worker adds to every call it forwards. The local server takes it for the current Key or the one before it, for 60 seconds, and answers 401 to any call without one but `/health`. It is dropped before the call reaches a Plugin Server, which gets its `CONNECT_TOKEN` instead.
_Avoid_: Plugin key, page key, token

**Reachable**:
Whether the CLI could call its own URL from outside, through Cloudflare. A tunnel that stops answering three times in a row is opened again. A new one gets twenty, since Cloudflare can take ten minutes to publish its address.
_Avoid_: health, online

**Heartbeat**:
What the CLI sends Cloud every 5 minutes, and at once when the Address or what it reports changes, or Cloud asks for one at `/plugins/connect/report`: its Report is v8. Its answer is the only thing that says which Plugins run.
_Avoid_: ping, poll

**Plugin**:
One Plugin Cloud says this Computer runs, at most once, with its Runner and from its source. One turned off is neither run nor reported. One whose Release needs a newer CLI, has no Release that can be had, whose Setup checks fail, or whose Runner cannot run here, such as Docker not running, is never run, and its Status is Failed, naming why.
_Avoid_: Instance, Enabled Plugin, wanted, assigned

**Plugin Server**:
A program the CLI runs for one Plugin, serving its Plugin API, its MCP and its files on `PLUGIN_LISTEN`, and answering only calls that carry its `CONNECT_TOKEN`. It sets its Status and asks for its newest Credential on the Host API at `CONNECT_URL`. It keeps all its own data in `PLUGIN_DATA`, which only it reads. With `--checks` it only runs its Setup checks and prints what failed. It cannot tell which Runner started it.
_Avoid_: Plugin (alone, for the process), module, app

**Runner**:
What starts a Plugin Server, as the User picks for each Plugin on each Computer. Process runs `node` on this computer, on `127.0.0.1` and a free port. Docker runs `docker run --rm` attached, through the `docker` CLI, in a stock `node` image as the User's own uid, with no capabilities and a read-only root, listening on `0.0.0.0:8080` inside and published only on `127.0.0.1`, with the Plugin's data folder mounted at `/data`. Either gives back the log, when it exited and a way to stop it: SIGTERM, then SIGKILL after 10 seconds.
_Avoid_: driver, executor, sandbox

**Computer API**:
The Effect RPC the CLI serves on its own socket on this computer, for tools on this computer to ask for Statuses, a Plugin's log, a restart or a Report now. Apart from the control socket.
_Avoid_: control (that is the local socket), Connect API

**Host API**:
The Effect RPC the CLI serves every Plugin Server over HTTP on one port, at `CONNECT_URL`, knowing each caller by its `CONNECT_TOKEN`: `SetStatus`, starting with a line, ready, or failed with why; and `Credential`, the newest Credential Cloud signed for that Plugin, which follows each answer. A call with a token no running Plugin holds is refused, so a Plugin Server left from before a restart cannot speak for the new one. It listens on `127.0.0.1`, and on Linux on `0.0.0.0`, where a container reaches the host through the Docker bridge.
_Avoid_: Connect API, Computer API (that is the Hub's), control socket

**Credential**:
What Cloud signs for each Plugin in every answer, valid for ten minutes. A Plugin Server gets it in `CONNECT_CREDENTIAL` when it starts and asks the Host API for the newest one after; the CLI never restarts a Plugin for a new one.
_Avoid_: token, key

**Release**:
What a Plugin runs: `plugin.json` and the files it names by sha256, `server.mjs`, `ui.mjs`, `ui.css`, `icon.svg` and `tables.json` among them. From Cloud, for an official Plugin, it is the archive the answer names by URL and by the hash of its files, downloaded once, refused when its files are not that hash, and named by the first 12 characters of the hash; a URL that starts with `/` is asked of the Cloud itself. From GitHub it is the newest release tagged `<plugin>@<semver>` with the asset `<plugin>-<version>.tgz`, not a draft or prerelease; each repo is asked at most every ten minutes, with its ETag, and not again before a rate limit resets. From a local folder it is the kit's build, named `local-<content hash>` and built again when the folder's files change. Each is checked before it is kept once in `~/.cache/kestack/connect/packages/<plugin>/<version>/`. Process runs its `server.mjs`; Docker mounts its folder read-only. A new Release is a new Plugin child; the old one stops first, so two never share a data folder.
_Avoid_: Version, Package, bundle, download

**Plugin data**:
A Plugin's own folder, `plugins/<plugin>/data/` in the Computer's folder, beside its `plugin.log`, the `version` it last ran and the `tables/` of each Release it ran, the same for every Release and kept when the Plugin is turned off. It is `PLUGIN_DATA` under Process and mounted at `/data` under Docker. The CLI makes it and never reads, changes or deletes it, but for the Data move, Setting aside and `remove --delete-data`.
_Avoid_: storage, cache, Instance data

**Plugin id**:
A Plugin's name; there are no owner tags. See [../CONTEXT.md](../CONTEXT.md).

**Table check**:
Before a Plugin takes a newer Release, the CLI compares its `tables.json` with the `tables/<version>.json` kept from each Release it ran, with std-toolkit's snapshot diff. A breaking or unverifiable change keeps the Release it runs, and its update line says why: `<version> not taken: it can't read the data <plugin> keeps here (…); run ke-connect update <plugin> --force to take it and set that data aside`. It never reads the Plugin's data to decide.
_Avoid_: migration check, compatibility

**Setting aside**:
What the CLI does before it first runs a Release its User forced past the Table check: it renames `plugin.db` and its `-wal`, `-shm` and `-journal` in the Plugin's data folder to `plugin.<the previous Release>.db` beside them, or `plugin.earlier.db` when it never knew the previous one, never onto a name that is taken, renames `tables/` the same way, and logs it. Nothing is deleted. The flag that forces it is kept in `ke-connect.db` and used up once the Release starts. A restart of that Release sets nothing aside.
_Avoid_: reset, wipe, backup

**Build**:
What turns a Plugin's folder into its Package in `dist/package/`: `server.mjs` bundled with everything it imports, `ui.mjs` and `ui.css` with their own React, `icon.svg`, `tables.json` from the server's own `--describe`, and `plugin.json` naming each by its sha256. `ke-connect build` runs it, and so does a local folder's Release, in a `ke-connect build` of its own.
_Avoid_: connect-plugin build, bundle

**Data move**:
What the CLI does once, before it runs any Plugin, for Plugin data from before a Plugin ran once per Computer: each entry of `plugins/<plugin>/default/` moves up into `plugins/<plugin>/`, unless something of that name is there already, and `default/` goes once it is empty. Nothing is deleted. Any other old folder in a Plugin's folder is left alone, and the CLI warns of it.
_Avoid_: migration (that is the Plugin's own)

**Backup**:
A copy of `ke-connect.db`, made with `VACUUM INTO` the first time each version of the CLI opens it, the last three kept.
_Avoid_: snapshot

**Stopped**:
The Cli's last State, with why: Requested, Removed, Outdated with Cloud's line, or Failed with a reason. `ke-connect` exits 0, 1, 75 or 1.
_Avoid_: ended, exited
