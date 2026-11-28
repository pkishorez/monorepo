# Connect

How a computer is connected to the cloud so its User can reach it from anywhere: `ke-connect` signs in, opens a tunnel, reports its Heartbeat to Connect Cloud, and runs the Plugins Connect Cloud enables for it. Connect Cloud's own words are in [../cloud/CONTEXT.md](../cloud/CONTEXT.md).

## The story

1. `ke-connect serve` takes the **control socket**, so one name runs once on a computer, and opens `ke-connect.db`.
2. **Connect · SigningIn.** It uses the saved Sign-in, or signs in with a device code the first time.
3. **Connect · SignedIn.** The **Tunnel** opens the local port, holds the **Key**, and starts the Cloudflare tunnel to the port.
4. The **Heartbeat** reports the **Address** to Connect Cloud, which answers with the **Enabled Plugins** and every Computer of the User, kept for the **Directory**.
5. One **Plugin Server** runs per Enabled Plugin, and asks the **Host API** on its own socket who it is and for the Directory. On the tunnel, every call that carries the Key goes to the **Computer API** at `/rpc`, or to a Plugin Server at `/plugins/<name>/<sha256>/rpc` or `/mcp`.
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
│   │   ├── sends EnabledPluginsChanged          stays; one Plugin per name@sha#restarts
│   │   ├── sends CloudAnswered { computers }    stays; kept unless only Last Seen changed, so the Directory changes only then
│   │   ├── sends SignedOut                      → SigningIn{who}
│   │   ├── sends ConnectionRemoved              → Stopped{Removed}
│   │   └── sends CliOutdated { line }           → Stopped{Outdated}
│   ├── worker aging × answeredAt                45s after the last answer
│   │   └── sends AnswerAged                     stays; every other Computer in the Directory is not reachable
│   ├── worker refusal × name                    warns once of each enabled Plugin it cannot run, and why
│   ├── worker computer                          answers the Computer API on its own socket
│   │   ├── sends ReportRequested                stays; the Heartbeat reports at once
│   │   └── sends RestartRequested { plugin }    stays; a fresh Plugin child, its restarts one more
│   ├── child Tunnel
│   │   ├── emits TunnelAddressChanged           stays; the Heartbeat reports at once
│   │   └── emits TunnelFailed { reason }        → Stopped{Failed}
│   └── child Plugin × name@sha#restarts         Props: this Computer and the Directory
│       └── emits StatusChanged { name, status } stays; kept in statuses, sent in each Report
└── Stopped { why }                              Requested | Removed | Outdated{line} | Failed{reason}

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
├── Downloading, Starting { step }, Ready
│   ├── worker run                               download, check the sha, start, watch
│   │   ├── sends PluginDownloaded               → Starting
│   │   ├── sends PluginStep { step }            stays Starting, on the step the Plugin Server names
│   │   ├── sends PluginReady                    → Ready
│   │   └── sends PluginFailed { why, log }      → Failed: the reason the Plugin Server gave, else `exited with <code>`; emits StatusChanged on every move
│   └── worker host                              answers the Host API on its own socket: Self, and the Directory from its Props as they change; when it cannot, warns and tries again, waiting longer each time, up to 10s
└── Failed { why, log }                          stays until the User restarts it over the Computer API, which Invokes a fresh Plugin, or a new Release arrives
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
│   └── pluginHome             where each Plugin gets its own place
│       ├── data, state, cache each Plugin's folder is <folder>/<name>
│       └── sockets            each Plugin's socket is <prefix><name><suffix>, its Host API's <prefix><name>.host<suffix>: a unix socket, or a named pipe on Windows
├── address                    the Tunnel's last URL and Key
├── plugins                    what Connect Cloud enabled and this computer can run, name → Release
├── refused                    what Connect Cloud enabled that this computer cannot run, name → why
├── statuses                   each of those Plugins' Status, name → { state, detail }
├── computers                  every Computer of the User as the last Answer that changed more than Last Seen lists them, this one too; the Directory is made from them, with this Computer's own Address and statuses
├── answeredAt                 when Connect Cloud last answered a Report
├── checkedAt                  when that answer's age was last read: at each answer, and 45s after it
├── restarts                   how many times the User restarted each Plugin, in its child's key
├── reportsAsked               how many times the Computer API asked for a Report now
└── signIn                     when it last signed in, and how often Connect Cloud refused it soon after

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
├── name, release
├── home                       its folders, socket, Host API socket and log file
├── readyAt                    when it last said it was ready
└── props                      from Connect, never kept
    ├── computer               this Computer's id and name, for Self
    └── directory              the Directory, this Computer first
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
The secret every call must carry, as the `key.<key>` subprotocol on a WebSocket or the `ke-connect-key` header on HTTP. New on every start and every hour; the one before it is still taken for two minutes after, so a Plugin holding a Directory from before the rotation is not refused. A socket open when it changes stays open.
_Avoid_: token, password

**Reachable**:
Whether Connect could call its own URL from outside, through Cloudflare. A tunnel up but unreachable three times in a row is opened again.
_Avoid_: health, online

**Heartbeat**:
The Report sent to Connect Cloud every 15 seconds, and at once when the Address changes. Its answer is the only thing that says which Plugins run.
_Avoid_: ping, poll

**Enabled Plugins**:
The Plugins Connect Cloud says this Computer runs, each at one Release. A name that cannot be a folder or socket name, or would make a socket path too long, is never run, and Connect warns once, naming it and why.
_Avoid_: wanted, assigned

**Plugin Server**:
A program Connect runs beside itself, in its own process, serving its Plugin API, its MCP or both on the socket Connect gives it, and run by one `Plugin` child. It asks the Host API for anything outside itself. It keeps all its own data in its own Std Tables, in its Plugin data, which only it reads. It imports `@kestack/connect/plugin`.
_Avoid_: Plugin (alone, for the process), module, app

**Computer API**:
The Effect RPC Connect itself serves at `/rpc` on the Tunnel, behind the Key, for the App to reach this Computer rather than one of its Plugins. Apart from the control socket, which answers only on this computer.
_Avoid_: control (that is the local socket), Connect API

**Host API**:
The Effect RPC Connect serves to each Plugin Server on a socket of that Plugin's own, named in `KE_HOST_SOCKET`: `Self`, this Computer and this Plugin, and `Directory`, a stream. Served by the Plugin child while it runs, so it starts again with a restarted Plugin; a Plugin Server subscribes again by itself.
_Avoid_: Connect API, Computer API (that is the App's), control socket

**Directory**:
Every Computer of the User from the last Answer, with its URL, Key and whether it is reachable, and each one's Plugins with their Status and the URLs of their API and MCP. This Computer is first, marked as itself, with its own live Address and Statuses rather than Connect Cloud's copy. A name no Plugin can have is left out. When Connect Cloud has not answered for 45 seconds, the online window, every other Computer is not reachable, since its Key may have rotated. A change of Last Seen alone sends no new Directory. Fake mode builds it with the same `directoryFrom` from `@kestack/connect/plugin`.
_Avoid_: registry, catalog

**Release**:
One build of a Plugin Server, named by the sha256 of its one file. A new Release is a new Plugin child; the old one stops first, so two never share a data folder.
_Avoid_: version

**Plugin data**:
A Plugin's own folder, `plugins/<name>/` in the Computer's data folder, the same for every Release. Connect makes it and never reads, changes or deletes it, unless `remove --delete-data` says so.
_Avoid_: storage, cache

**Backup**:
A copy of `ke-connect.db`, made with `VACUUM INTO` the first time each version of `ke-connect` opens it, the last three kept.
_Avoid_: snapshot

**Stopped**:
Connect's last State, with why: Requested, Removed, Outdated with Connect Cloud's line, or Failed with a reason. `ke-connect` exits 0, 1, 75 or 1.
_Avoid_: ended, exited
