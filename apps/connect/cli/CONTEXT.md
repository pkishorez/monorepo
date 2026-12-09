# CLI

How a Computer is connected so its User can reach it from anywhere: the CLI, run as `ke-connect`, signs in, opens a Tunnel, sends its Heartbeat to Cloud, and runs the Plugins Cloud lists for it. Cloud's own words are in [../cloud/CONTEXT.md](../cloud/CONTEXT.md).

## The story

1. `ke-connect serve` takes the **control socket**, so one name runs once on a computer, and opens `ke-connect.db`.
2. **Connect · SigningIn.** It uses the saved Sign-in, or signs in with a device code the first time.
3. **Connect · SignedIn.** The **Tunnel** opens the local port, holds the **Key**, and starts the Cloudflare tunnel to the port.
4. The **Heartbeat** sends the **Address** to Cloud, which answers with the **Plugins** this Computer runs and every Computer of the User, kept for the **Directory**.
5. Before any Plugin runs, the **Data move** lifts each Plugin's old `default` folder up into the Plugin's own folder.
6. One **Plugin Server** runs per Plugin, from its **Version** in the shared cache, started by its **Runner** as a process or in Docker, on the address the CLI gives it. It sets its Status, and asks for the Directory if it needs it, on the **Host API**. On the Tunnel, every call that carries the Key goes to the **Computer API** at `/rpc`, or to a Plugin at `/plugins/<plugin>/<sha256>/rpc` or `/mcp`. A **Plugin key** opens only the last, for the Plugins its caller may reach. `/plugins/<plugin>/<sha256>/http/*` needs no Key: it goes to that Plugin's `/http/*`. A GET for `/plugin-assets/<this computer>/<plugin>/<file>` needs no Key: it goes to that Plugin's `/assets/<file>`.
7. Signed out, everything below Sign-in stops and the CLI signs in again. Removed, Outdated or stopped, Connect is **Stopped** and `ke-connect` ends.

## The tree

```
Connect                                          (root)
├── in every State
│   └── worker control                           answers `status` and `stop` on the control socket
│       └── sends StopRequested                  → Stopped{Requested}
├── SigningIn { who | null }
│   └── worker signIn                            the saved Sign-in, else a device code; claims the Computer
│       ├── sends SignedIn { who }               → SignedIn
│       └── sends SignInFailed { reason }        → Stopped{Failed}
├── SignedIn { who }
│   ├── worker heartbeat                         a Heartbeat every 15s, and at once on a new Address, a Status or Report Now
│   │   ├── sends OfficialChanged { plugins }    stays; what Cloud lists, handed to Plugins as a Prop
│   │   ├── sends CloudAnswered { computers }    stays; kept unless only Last Seen changed, so the Directory changes only then
│   │   ├── sends SignedOut                      → SigningIn{who}
│   │   ├── sends ConnectionRemoved              → Stopped{Removed}
│   │   └── sends CliOutdated { line }           → Stopped{Outdated}
│   ├── worker aging × answeredAt                45s after the last answer
│   │   └── sends AnswerAged                     stays; every other Computer in the Directory is not reachable
│   ├── child Tunnel                             gets the routes as a Prop
│   │   ├── emits TunnelAddressChanged           stays; the Heartbeat is sent at once
│   │   └── emits TunnelFailed { reason }        → Stopped{Failed}
│   └── child Plugins                            gets the official Plugins, the Computers, the Address and the answer's age as Props
│       ├── emits Changed { statuses, routes }   stays; statuses sent in the next Heartbeat, routes handed to the Tunnel
│       └── emits ReportRequested                stays; the Heartbeat is sent at once
└── Stopped { why }                              Requested | Removed | Outdated{line} | Failed{reason}

Plugins                                          one State; every Plugin this Computer runs
├── worker official × the official Plugins       sends PluginsChanged { plugins } when the Prop changes
├── worker refusal × plugin                      warns once of each Plugin it cannot run, and why
├── worker host                                  the Data move first, then answers the Host API on one port, knowing each Plugin by its token
│   ├── sends HostOpened { port }                no Plugin starts before it
│   └── sends StatusSet { key, status }          kept in said, handed to that Plugin child as a Prop
├── worker computer                              answers the Computer API on its own socket
│   ├── sends ReportRequested                    emits ReportRequested
│   └── sends RestartRequested { plugin }        a fresh Plugin child, its restarts one more
├── worker prune                                 every hour, deletes cached Versions no Plugin here runs, unused for a day
└── child Plugin × plugin@sha#restarts, or plugin@stopped
    ├── emits Prepared { port, token, uses }     kept in places, for the routes, the Host API and the Plugin keys
    └── emits StatusChanged { status }           kept in statuses
                                                 emits Changed whenever its Plugins, places or statuses move

Tunnel
├── in every State
│   ├── worker server                            the local port; checks each call's Key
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
    └── worker reachability                      calls its own URL through Cloudflare every minute
        ├── sends TunnelReachable                reachable = true
        └── sends TunnelUnreachable              reachable = false; the third in a row → SettingUp

Plugin
├── Preparing, Starting { line }, Ready
│   └── worker run, once the Host API listens    the Runner can run here, the Version is new enough, fetched or snapshot into the cache, pick a port and a token, start, watch
│       ├── sends StartFailed { why }            → Failed: Docker is not available, the CLI it needs, or why the Version cannot be had
│       ├── sends Prepared { port, token }       → Starting
│       ├── sends Exited { code, log }           → Failed: `exited with <code>`
│       ├── sends TimedOut { log }               → Failed: not ready within 1 minute
│       └── sends StatusSet { status, log }      each time the said Prop changes:
│           ├── starting { line }                stays Starting, on the line the Plugin Server gave
│           ├── ready                            → Ready
│           └── failed { why }                   → Failed: the reason the Plugin Server gave
│                                                emits StatusChanged on every move
├── Failed { why, log }                          stays until the User restarts it over the Computer API, which Invokes a fresh Plugin, or a new Version arrives; its Plugin Server is stopped
└── Stopped                                      the User stopped it in the Hub; never run
```

## The model

Each Actor's Model is what it is and how it runs, both fixed from its
Input, then the few facts its Messages change.

```text
Connect
├── connection                 what this Computer is
│   ├── name                   its name on this computer: main
│   ├── computerName           how the Hub lists it: Ada-MacBook
│   ├── cloud                  the Cloud it sends its Heartbeat to
│   └── version                this CLI's, sent in each Heartbeat
├── settings                   how it runs
│   ├── heartbeatEvery         between Heartbeats
│   ├── firstRetryAfter        the first wait before signing in again; it doubles each time
│   ├── tunnel                 handed to the Tunnel as its Input
│   ├── home                   this Computer's one folder; each Plugin's is plugins/<plugin>/, its Versions come from the shared cache
│   └── computerSocket         where the Computer API answers, for the Tunnel's router
├── address                    the Tunnel's last URL and Key
├── official                   the Plugins Cloud last listed, handed to Plugins
├── statuses                   every Plugin's Status as Plugins last emitted it
├── routes                     each running Plugin's hash, port, token, what it uses, handed to the Tunnel's router
├── computers                  every Computer of the User as the last answer that changed more than Last Seen lists them, this one too
├── answeredAt                 when Cloud last answered a Heartbeat
├── checkedAt                  when that answer's age was last read: at each answer, and 45s after it
├── reportsAsked               how many times the Computer API asked for a Heartbeat now
└── signIn                     when it last signed in, and how often Cloud refused it soon after

Plugins
├── home, computer, version    from Connect: the Computer's folder and name, and the CLI's version
├── computerId, computerSocket this Computer's id in the Directory, and where the Computer API answers
├── plugins                    what Cloud lists whose names can be folders, plugin → { Version, Runner, running }
├── refused                    what Cloud lists whose names cannot, plugin → why
├── statuses                   every Plugin's Status, plugin → Status
├── restarts                   how many times the User restarted each Plugin, in its child's key; it starts at 0 on each Sign-in
├── hostPort                   the Host API's port, once it listens
├── places                     each running Plugin child's port and token, by its key
└── said                       the last Status each Plugin child's Plugin Server set on the Host API, by its key

Tunnel
├── settings
│   ├── port                   the local port; any free one when 0
│   ├── origins                browser pages allowed to call
│   ├── reachEvery             between calls to its own URL
│   └── rotateKeyEvery         between new Keys
├── listening                  the port open now
├── key                        the Key callers need now
├── previousKey                the Key before it, still taken for two minutes after a rotation
├── opening                    which cloudflared start this is
└── unreachable                failed reach checks in a row

Plugin
├── plugin, version, runner, running
├── computer, cli              this Computer's name, for its container's, and the CLI's version, for the Version's Minimum CLI
├── home                       its data folder and log file
├── props                      hostPort, for CONNECT_URL, and said, what its Plugin Server last set
├── port                       where its Plugin Server listens, picked when it is prepared
├── token                      new on every start: how the Host API knows it, and what it checks on every call
└── readyAt                    when it last said it was ready
```

## Your own Plugins

`ke-connect upload <folder> [--force]` reads a Plugin built by `connect-plugin build`, its `dist/package` or that folder itself: `plugin.json` and every file it lists, at most 10 MB. `ke-connect yours` lists what the User Uploaded, and `ke-connect delete <plugin> [--yes]` deletes one, after asking. Each signs in as the Computer `--name` does, `main` unless given, through its saved Sign-in, or with a device code if it has none, and calls Cloud's Upload API at `/rpc/upload`, whose contract the CLI owns at `@kestack/connect/upload`. A refused Upload prints why, and that `--force` starts its tables afresh on every Computer.

## Language

**Connect**:
The root Actor of the CLI: signed in, reachable through its Tunnel, running its Plugins.
_Avoid_: daemon, agent, server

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
The secret every call but an Asset's or one through a Plugin's `/http` door must carry, or a Plugin key made from it, as the `key.<key>` subprotocol on a WebSocket or the `ke-connect-key` header on HTTP. New on every start and every hour; the one before it is still taken for two minutes after, so a Plugin holding a Directory from before the rotation is not refused. A socket open when it changes stays open.
_Avoid_: token, password

**Plugin key**:
What a Plugin UI calls Plugins with instead of the Key: `<plugin>.<mac>`, the HMAC of the Plugin's name under the Key, made by the Cloud API and taken for the current Key or the one before it. It opens `/plugins/<plugin>/<sha256>/rpc` or `/mcp` of its own Plugin and of each Plugin its `plugin.json` `uses`; never the Computer API. Each call it opens reaches the Plugin with `ke-connect-caller: <plugin>`, and a call with the Key with `ke-connect-caller: connect`.
_Avoid_: page key, sub-key, token

**Reachable**:
Whether the CLI could call its own URL from outside, through Cloudflare. A tunnel up but unreachable three times in a row is opened again.
_Avoid_: health, online

**Heartbeat**:
What the CLI sends Cloud every 15 seconds, and at once when the Address changes. Its answer is the only thing that says which Plugins run.
_Avoid_: Report, ping, poll

**Plugin**:
One Plugin Cloud says this Computer runs, at most once, with its Runner and at one Version. One whose name cannot be a folder name, whose Version needs a newer CLI, or whose Runner cannot run here, such as Docker not running, is never run, and its Status is Failed, naming why.
_Avoid_: Instance, Enabled Plugin, wanted, assigned

**Plugin Server**:
A program the CLI runs for one Plugin, serving its Plugin API, its MCP or both on `PLUGIN_LISTEN`, and answering only calls that carry its `CONNECT_TOKEN`. It sets its Status and asks for anything outside itself on the Host API at `CONNECT_URL`. It keeps all its own data in `PLUGIN_DATA`, which only it reads. It cannot tell which Runner started it.
_Avoid_: Plugin (alone, for the process), module, app

**Runner**:
What starts a Plugin Server, as the User picks for each Plugin on each Computer. Process runs `node` on this computer, on `127.0.0.1` and a free port. Docker runs `docker run --rm` attached, through the `docker` CLI, in a stock `node` image as the User's own uid, with no capabilities and a read-only root, listening on `0.0.0.0:8080` inside and published only on `127.0.0.1`, with the Plugin's data folder mounted at `/data`. Either gives back the log, when it exited and a way to stop it: SIGTERM, then SIGKILL after 10 seconds.
_Avoid_: driver, executor, sandbox

**Computer API**:
The Effect RPC the CLI itself serves at `/rpc` on the Tunnel, behind the Key, for the Hub to reach this Computer rather than one of its Plugins. Apart from the control socket, which answers only on this computer.
_Avoid_: control (that is the local socket), Connect API

**Host API**:
The Effect RPC the CLI serves every Plugin Server over HTTP on one port, at `CONNECT_URL`, knowing each caller by its `CONNECT_TOKEN`: `SetStatus`, starting with a line, ready, or failed with why; and `Directory`, a stream. A call with a token no running Plugin holds is refused, so a Plugin Server left from before a restart cannot speak for the new one. It listens on `127.0.0.1`, and on Linux on `0.0.0.0`, where a container reaches the host through the Docker bridge.
_Avoid_: Connect API, Computer API (that is the Hub's), control socket

**Directory**:
Every Computer of the User from the last answer, with its URL, Key and whether it is reachable, and each one's Plugins with their Status and the URLs of their API and MCP. This Computer is first, marked as itself, with its own live Address and Statuses rather than Cloud's copy. A name no Plugin can have is left out. When Cloud has not answered for 45 seconds, the online window, every other Computer is not reachable, since its Key may have rotated. A change of Last Seen alone sends no new Directory. Fake mode builds it with the same `directoryFrom` from `@kestack/connect/heartbeat`.
_Avoid_: catalog

**Version**:
What a Plugin runs: the sha256 of its `plugin.json`, the base URL holding it, Cloud's for an Official Plugin and `<Cloud>/own/<owner tag>` for one of the User's own, the Minimum CLI it needs, and whether it is fresh; `plugin.json` and the files it names by sha256, `server.mjs` among them. Kept once in the shared cache, `~/.cache/kestack/connect/packages/<hash>/`, fetched from Cloud and checked. Process runs its `server.mjs`; Docker mounts its folder read-only. Pruned once no Plugin here runs it and it has gone unused for a day. A new Version is a new Plugin child; the old one stops first, so two never share a data folder.
_Avoid_: Release, Package, bundle, download

**Plugin data**:
A Plugin's own folder, `plugins/<plugin>/data/` in the Computer's folder, beside its `plugin.log`, the same for every Version and kept when the Plugin is turned off. It is `PLUGIN_DATA` under Process and mounted at `/data` under Docker. The CLI makes it and never reads, changes or deletes it, but for the Data move, Setting aside and `remove --delete-data`.
_Avoid_: storage, cache, Instance data

**Plugin id**:
What a Plugin is known by on a Computer: an Official Plugin's name, and `<name>--<owner tag>` for one of Yours, the same as its Plugin UI's subdomain. It names the Plugin's folder, its Asset Refs, its calls at `/plugins/<id>/<sha256>/...`, its Plugin key, its Status and its place in the Directory, so one of Yours never shares a folder with an Official Plugin of the same name.
_Avoid_: plugin name (for one of Yours), slug

**Setting aside**:
What the CLI does before it first runs a fresh Version, one its User forced past Cloud's table check: it renames `plugin.db` and its `-wal`, `-shm` and `-journal` in the Plugin's data folder to `plugin.<the previous Version's hash, 12 digits>.db` beside them, or `plugin.earlier.db` when it never knew the previous one, never onto a name that is taken, and logs it. Its Assets stay, and nothing is deleted. The Plugin's folder keeps the hash it last ran in `version`, so a restart of that Version sets nothing aside.
_Avoid_: reset, wipe, backup

**Data move**:
What the CLI does once, before it runs any Plugin, for Plugin data from before a Plugin ran once per Computer: each entry of `plugins/<plugin>/default/` moves up into `plugins/<plugin>/`, unless something of that name is there already, and `default/` goes once it is empty. Nothing is deleted. Any other old folder in a Plugin's folder is left alone, and the CLI warns of it.
_Avoid_: migration (that is the Plugin's own)

**Backup**:
A copy of `ke-connect.db`, made with `VACUUM INTO` the first time each version of the CLI opens it, the last three kept.
_Avoid_: snapshot

**Stopped**:
Connect's last State, with why: Requested, Removed, Outdated with Cloud's line, or Failed with a reason. `ke-connect` exits 0, 1, 75 or 1.
_Avoid_: ended, exited
