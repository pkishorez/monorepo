# Connect

How a computer is connected to the cloud so its User can reach it from anywhere: `ke-connect` signs in, opens a tunnel, reports its Heartbeat to Connect Cloud, and runs the Instances Connect Cloud lists for it and the Local Plugins in its own registry. Connect Cloud's own words are in [../cloud/CONTEXT.md](../cloud/CONTEXT.md).

## The story

1. `ke-connect serve` takes the **control socket**, so one name runs once on a computer, and opens `ke-connect.db`.
2. **Connect · SigningIn.** It uses the saved Sign-in, or signs in with a device code the first time.
3. **Connect · SignedIn.** The **Tunnel** opens the local port, holds the **Key**, and starts the Cloudflare tunnel to the port.
4. The **Heartbeat** reports the **Address** to Connect Cloud, which answers with the **Instances** and every Computer of the User, kept for the **Directory**. Beside them, each **Local Plugin** in the **Computer registry** is one more Instance, `<name>/default`, reported in the next Report with its title, what it uses and its files.
5. One **Plugin Server** runs per Instance, from its **Package** in the shared cache, started by its **Runner** as a process or in Docker, on the address Connect gives it. It sets its Status, and asks for the Directory if it needs it, on the **Host API**. On the tunnel, every call that carries the Key goes to the **Computer API** at `/rpc`, or to the Computer registry at `/registry/rpc` and `/registry/packages/<hash>/<file>`, or to an Instance at `/plugins/<plugin>/<instance>/<sha256>/rpc` or `/mcp`. A **Plugin key** opens only the last, for the Plugins its caller may reach, and its own Local Plugin's Package. `/plugins/<plugin>/<instance>/http/*` needs no Key: it goes to that Instance's `/http/*`. A GET for `/plugin-assets/<this computer>/<plugin>/<instance>/<file>` needs no Key: it goes to that Instance's `/assets/<file>`.
6. Signed out, everything below Sign-in stops and Connect signs in again. Removed, Outdated or stopped, Connect is **Stopped** and `ke-connect` ends.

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
│   ├── worker heartbeat                         a Report every 15s, and at once on a new Address, a Plugin Status or Report Now
│   │   ├── sends InstancesChanged { instances } stays; what Connect Cloud lists, handed to Plugins as a Prop
│   │   ├── sends CloudAnswered { computers }    stays; kept unless only Last Seen changed, so the Directory changes only then
│   │   ├── sends SignedOut                      → SigningIn{who}
│   │   ├── sends ConnectionRemoved              → Stopped{Removed}
│   │   └── sends CliOutdated { line }           → Stopped{Outdated}
│   ├── worker aging × answeredAt                45s after the last answer
│   │   └── sends AnswerAged                     stays; every other Computer in the Directory is not reachable
│   ├── child Tunnel                             gets the routes as a Prop
│   │   ├── emits TunnelAddressChanged           stays; the Heartbeat reports at once
│   │   └── emits TunnelFailed { reason }        → Stopped{Failed}
│   └── child Plugins                            gets the official Instances, the Computers, the Address and the answer's age as Props
│       ├── emits Changed { statuses, locals, routes } stays; statuses and locals reported in the next Report, routes handed to the Tunnel
│       └── emits ReportRequested                stays; the Heartbeat reports at once
└── Stopped { why }                              Requested | Removed | Outdated{line} | Failed{reason}

Plugins                                          one State; every Instance this Computer runs
├── worker official × the official Instances     sends InstancesChanged { instances } when the Prop changes
├── worker refusal × instance                    warns once of each Instance it cannot run, and why
├── worker host                                  answers the Host API on one port, knowing each Instance by its token
│   ├── sends HostOpened { port }                no Instance starts before it
│   └── sends StatusSet { key, status }          kept in said, handed to that Instance child as a Prop
├── worker computer                              answers the Computer API on its own socket
│   ├── sends ReportRequested                    emits ReportRequested
│   └── sends RestartRequested { plugin, name }  a fresh Instance child, its restarts one more
├── worker locals                                follows the Computer registry
│   └── sends LocalsListed { locals }            one Instance child per Local Plugin no official Plugin is named as
├── worker reserve × official names              hands the Computer registry every official Plugin name the Answers list
├── worker prune                                 every hour, deletes cached Packages no Instance here runs, unused for a day
└── child Instance × plugin/instance@sha#restarts, or plugin/instance@stopped
    ├── emits Prepared { port, token, uses }     kept in places, for the routes, the Host API and the Plugin keys
    └── emits StatusChanged { status }           kept in statuses
                                                 emits Changed whenever its Instances, places or statuses move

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

Instance
├── Preparing, Starting { line }, Ready
│   └── worker run, once the Host API listens    the Runner can run here, the Release is new enough, its Package fetched or snapshot into the cache, pick a port and a token, start, watch
│       ├── sends StartFailed { why }            → Failed: Docker is not available, the version it needs, or why the Release cannot be had
│       ├── sends Prepared { port, token }       → Starting
│       ├── sends Exited { code, log }           → Failed: `exited with <code>`
│       ├── sends TimedOut { log }               → Failed: not ready within 1 minute
│       └── sends StatusSet { status, log }      each time the said Prop changes:
│           ├── starting { line }                stays Starting, on the line the Plugin Server gave
│           ├── ready                            → Ready
│           └── failed { why }                   → Failed: the reason the Plugin Server gave
│                                                emits StatusChanged on every move
├── Failed { why, log }                          stays until the User restarts it over the Computer API, which Invokes a fresh Instance, or a new Release arrives; its Plugin Server is stopped
└── Stopped                                      the User stopped it in the App; never run
```

## The model

Each Actor's Model is what it is and how it runs, both fixed from its
Input, then the few facts its Messages change.

```text
Connect
├── connection                 what this Computer is
│   ├── name                   its name on this computer: main
│   ├── computerName           how the App lists it: Ada-MacBook
│   ├── cloud                  the Connect Cloud it reports to
│   └── version                this ke-connect's, sent in each Report
├── settings                   how it runs
│   ├── heartbeatEvery         between Reports
│   ├── firstRetryAfter        the first wait before signing in again; it doubles each time
│   ├── tunnel                 handed to the Tunnel as its Input
│   ├── home                   this Computer's one folder; each Instance's is plugins/<plugin>/<instance>/, its registry is registry/, its Packages come from the shared cache
│   └── computerSocket         where the Computer API answers, for the Tunnel's router
├── address                    the Tunnel's last URL and Key
├── official                   the Instances Connect Cloud last listed, handed to Plugins
├── statuses                   every Instance's Status as Plugins last emitted it, the Local Plugins' too
├── locals                     each Local Plugin run here, with its title, what it uses and its files, sent in each Report
├── routes                     each running Instance's hash, port, token, what its Plugin uses and whether it is Local, handed to the Tunnel's router
├── computers                  every Computer of the User as the last Answer that changed more than Last Seen lists them, this one too
├── answeredAt                 when Connect Cloud last answered a Report
├── checkedAt                  when that answer's age was last read: at each answer, and 45s after it
├── reportsAsked               how many times the Computer API asked for a Report now
└── signIn                     when it last signed in, and how often Connect Cloud refused it soon after

Plugins
├── home, computer, version    from Connect: the Computer's folder and name, and ke-connect's version
├── computerId, computerSocket this Computer's id in the Directory, and where the Computer API answers
├── instances                  what Connect Cloud lists whose names can be folders, and each Local Plugin, plugin/instance → { Release, Runner, running }
├── refused                    what Connect Cloud lists whose names cannot, plugin/instance → why
├── statuses                   every Instance's Status, plugin → instance → Status
├── locals                     the Computer registry's Listings, as it last listed them
├── restarts                   how many times the User restarted each Instance, in its child's key; it starts at 0 on each Sign-in
├── hostPort                   the Host API's port, once it listens
├── places                     each running Instance child's port and token, by its key
└── said                       the last Status each Instance child's Plugin Server set on the Host API, by its key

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

Instance
├── plugin, name, release, runner, running
├── computer, version          this Computer's name, for its container's, and ke-connect's version, for the Release's minConnect
├── home                       its data folder and log file
├── props                      hostPort, for CONNECT_URL, and said, what its Plugin Server last set
├── port                       where its Plugin Server listens, picked when it is prepared
├── token                      new on every start: how the Host API knows it, and what it checks on every call
└── readyAt                    when it last said it was ready
```

## Language

**Connect**:
The `ke-connect` program on a computer and the root Actor that runs it: signed in, reachable through its Tunnel, running its Plugins.
_Avoid_: daemon, agent, server

**Computer**:
One running `ke-connect`, signed in as one User to one Connect Cloud, with its own name on this machine, kept with its id in `ke-connect.db`. Two on one machine are two Computers.
_Avoid_: Connection, machine, device, host

**Sign-in**:
The saved proof of who the User is, in `ke-connect.db`, made by a device code and reused on every start.
_Avoid_: login, session, token

**Tunnel**:
The Cloudflare quick tunnel to the Computer's local port, and the Actor that holds the port, the Key and the tunnel.
_Avoid_: proxy, gateway

**Address**:
The Tunnel's URL and the current Key: how the App reaches the Computer. Its URL is null while the tunnel is setting up.
_Avoid_: endpoint, location

**Key**:
The secret every call but a Plugin Asset's or one through an Instance's `/http` door must carry, or a Plugin key made from it, as the `key.<key>` subprotocol on a WebSocket or the `ke-connect-key` header on HTTP. New on every start and every hour; the one before it is still taken for two minutes after, so a Plugin holding a Directory from before the rotation is not refused. A socket open when it changes stays open.
_Avoid_: token, password

**Plugin key**:
What a Plugin's page calls Instances with instead of the Key: `<plugin>.<mac>`, the HMAC of the Plugin's name under the Key, made by Connect Cloud's Reach API and taken for the current Key or the one before it. It opens `/plugins/<plugin>/<instance>/<sha256>/rpc` or `/mcp` of its own Plugin and of each Plugin its `plugin.json` `uses`, and the files of its own Local Plugin's Package; never the Computer API or the Registry API. Each call it opens reaches the Instance with `ke-connect-caller: <plugin>`, and a call with the Key with `ke-connect-caller: connect`.
_Avoid_: page key, sub-key, token

**Reachable**:
Whether Connect could call its own URL from outside, through Cloudflare. A tunnel up but unreachable three times in a row is opened again.
_Avoid_: health, online

**Heartbeat**:
The Report sent to Connect Cloud every 15 seconds, and at once when the Address changes. Its answer is the only thing that says which Instances run.
_Avoid_: ping, poll

**Instance**:
One Plugin Connect Cloud says this Computer runs under a name, with its Runner and at one Release. One whose name cannot be a folder name, whose Release needs a newer `ke-connect`, or whose Runner cannot run here, such as Docker not running, is never run, and its Status is Failed, naming why.
_Avoid_: Enabled Plugin, wanted, assigned

**Plugin Server**:
A program Connect runs for one Instance, serving its Plugin API, its MCP or both on `PLUGIN_LISTEN`, and answering only calls that carry its `CONNECT_TOKEN`. It sets its Status and asks for anything outside itself on the Host API at `CONNECT_URL`. It keeps all its own data in `PLUGIN_DATA`, which only it reads. It cannot tell which Runner started it.
_Avoid_: Plugin (alone, for the process), module, app

**Runner**:
What starts a Plugin Server, as the User picks for each Instance. Process runs `node` on this computer, on `127.0.0.1` and a free port. Docker runs `docker run --rm` attached, through the `docker` CLI, in a stock `node` image as the User's own uid, with no capabilities and a read-only root, listening on `0.0.0.0:8080` inside and published only on `127.0.0.1`, with the Instance's data folder mounted at `/data`. Either gives back the log, when it exited and a way to stop it: SIGTERM, then SIGKILL after 10 seconds.
_Avoid_: driver, executor, sandbox

**Computer API**:
The Effect RPC Connect itself serves at `/rpc` on the Tunnel, behind the Key, for the App to reach this Computer rather than one of its Plugins. Apart from the control socket, which answers only on this computer.
_Avoid_: control (that is the local socket), Connect API

**Host API**:
The Effect RPC Connect serves every Plugin Server over HTTP on one port, at `CONNECT_URL`, knowing each caller by its `CONNECT_TOKEN`: `SetStatus`, starting with a line, ready, or failed with why; and `Directory`, a stream. A call with a token no running Instance holds is refused, so a Plugin Server left from before a restart cannot speak for the new one. It listens on `127.0.0.1`, and on Linux on `0.0.0.0`, where a container reaches the host through the Docker bridge.
_Avoid_: Connect API, Computer API (that is the App's), control socket

**Directory**:
Every Computer of the User from the last Answer, with its URL, Key and whether it is reachable, and each one's Plugins with their Status and the URLs of their API and MCP. This Computer is first, marked as itself, with its own live Address and Statuses rather than Connect Cloud's copy. A name no Plugin can have is left out. When Connect Cloud has not answered for 45 seconds, the online window, every other Computer is not reachable, since its Key may have rotated. A change of Last Seen alone sends no new Directory. Fake mode builds it with the same `directoryFrom` from `@kestack/connect/heartbeat`.
_Avoid_: catalog

**Release**:
What an Instance runs: a Package's hash, the sha256 of its `plugin.json`, the base URL of the registry holding it, and its `minConnect`. An official one's URL is Connect Cloud's; a Local Plugin's is the `file:` URL of this Computer's registry folder. A new Release is a new Instance child; the old one stops first, so two never share a data folder.
_Avoid_: version

**Package**:
A Plugin as it ships: `plugin.json` and the files it names by sha256, `server.mjs` among them. Kept once in the shared cache, `~/.cache/kestack/connect/packages/<hash>/`, fetched from Connect Cloud's registry and checked, or snapshot from this Computer's registry, so an Instance never runs a folder being edited. Process runs its `server.mjs`; Docker mounts its folder read-only. Pruned once no Instance here runs it and it has gone unused for a day.
_Avoid_: bundle, download, release file

**Computer registry**:
This Computer's own Packages, one folder each in `registry/<name>/` of its folder, read every three seconds. `ke-connect plugin add`, `remove` and `list` change and read it directly, whether or not the Computer runs; the App reaches it through the tunnel: the Registry API at `/registry/rpc`, each file at `/registry/packages/<hash>/<file>`, and `AddPlugin` and `RemovePlugin` on the Computer API. Each Local Plugin it runs is reported to Connect Cloud, so a Plugin page can find it.
_Avoid_: custom folder, local registry

**Local Plugin**:
A Package in the Computer registry, run as the Instance `<name>/default` on the Process Runner, at its Package's hash, so it starts again when its folder changes. A name an official Plugin has, in any Answer or in Connect Cloud's registry, is refused when added and skipped when listed. Its Status is in the Computer API's Statuses and in each Report.
_Avoid_: Custom Plugin, user plugin

**Plugin data**:
An Instance's own folder, `plugins/<plugin>/<instance>/data/` in the Computer's folder, the same for every Release and kept when the Instance is deleted. It is `PLUGIN_DATA` under Process and mounted at `/data` under Docker. Connect makes it and never reads, changes or deletes it, unless `remove --delete-data` says so.
_Avoid_: storage, cache

**Backup**:
A copy of `ke-connect.db`, made with `VACUUM INTO` the first time each version of `ke-connect` opens it, the last three kept.
_Avoid_: snapshot

**Stopped**:
Connect's last State, with why: Requested, Removed, Outdated with Connect Cloud's line, or Failed with a reason. `ke-connect` exits 0, 1, 75 or 1.
_Avoid_: ended, exited
