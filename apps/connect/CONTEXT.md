# Connect

Connect lets one person reach their own Computers from any of their devices,
and use the Plugins those Computers run. It has two parts: `ke-connect` on
each Computer, and Connect Cloud, which holds the App and the Cloud API. Each
part's own words are in [ke-connect/CONTEXT.md](ke-connect/CONTEXT.md) and
[cloud/CONTEXT.md](cloud/CONTEXT.md); decisions are in [docs/adr/](docs/adr/).

## Language

### The parts

**Computer**:
A machine the User has set up `ke-connect` on, so it can be reached from
anywhere; the App lists it by name, such as Ada-MacBook. A second `ke-connect`
on the same machine, as a developer runs one, is another Computer.
_Avoid_: Connection (in this sense), host, server, machine, device

**ke-connect**:
The program that makes a machine a Computer: it signs in, opens the tunnel,
reports to Connect Cloud and runs the Computer's Plugins. Toward its
Plugins it is only a broker: it passes each call to the right one and knows
nothing of their data.
_Avoid_: CLI (in prose), daemon, agent, Connect server

**Connect Cloud**:
Everything at `connect.kishore.app`: the App and the Cloud API, shipped as
one. It knows the User's Computers, how to reach each, and which Plugins they
run.
_Avoid_: backend, control plane, Connect site, server

**App**:
The part of Connect Cloud the User opens on any device, the Computer itself
included, to reach their Computers and use their Plugins. A Kabuki Start app
on the Web Platform, served by Connect Cloud's Worker. It asks the Cloud API
for a Computer's Address, then talks to that Computer directly. It is built
in levels, each inside the one before: the Device, the Account, then
Plugins, the screens the User comes for, with Computers beside them for
setting up and checking on.
_Avoid_: Connect App, client, portal, dashboard, frontend

**Device**:
The browser on one phone or computer the App is open in: what holds
everything else, and what is set for it alone, such as its theme.
_Avoid_: client, browser (in prose), session

**Account**:
Who is signed in to the App on a Device, out of the accounts signed in
there, and everything of theirs the App knows: their Computers and which
Plugins each runs. Switching to another account starts all of it again.
_Avoid_: user (in this sense), profile, workspace

**Cloud API**:
The part of Connect Cloud that answers under `/rpc`: the Heartbeat at
`/rpc/heartbeat`, which only `ke-connect` calls, and the App's calls at
`/rpc/app`.
_Avoid_: API (alone, it means a Computer API or a Plugin API too), backend, server

**Computer API**:
The Effect RPC `ke-connect` itself serves at `/rpc` on a Computer's tunnel,
behind the Key, for the App to talk to the Computer rather than to one of its
Plugins: Report Now, every Plugin's Status as it changes, one Plugin's log,
restarting one Plugin, and the Computer's name. Never `stop`, which only the
control socket on the Computer itself answers.
_Avoid_: control socket (that is local only), Connect API, tunnel API

**Link**:
An open line from a caller, a Plugin UI or another Plugin, to one Plugin on
one Computer, at `/plugins/<name>/<sha256>/rpc` or `/mcp` on its tunnel,
made by the caller from a Directory URL and Key.
_Avoid_: connection, session, socket

**Account Settings**:
What the User sets once, kept in Connect Cloud: their Computers and which
Plugins each runs.
_Avoid_: global settings, preferences

**Computer Settings**:
What is set for one Computer, kept on that Computer by `ke-connect`: its
name. It never passes through Connect Cloud.
_Avoid_: local settings, device settings

**User**:
The one person a Computer belongs to: only they, signed in, reach it.
_Avoid_: owner, member, customer

### Plugins

**Plugin**:
One piece of functionality a Computer offers, always ours: a Plugin Server on
the Computer and, optionally, a Plugin UI in the App, each its own Kabuki app.
One package, `apps/connect/plugins/<name>/`, with the doors `contract` and
`server`, `ui` when it has screens, and `fake` when it has Edges.
_Avoid_: app, module, extension, integration

**Plugin Contract**:
What a Plugin is, running nothing, so its UI, its Server, its Fake and other
Plugins may all import it: its name and what it is about, its Plugin API and
Plugin MCP, and whether it has a Plugin UI.
_Avoid_: Plugin Definition (a Definition is Kabuki's Shape and Build), manifest, spec

**Plugin Server**:
A Plugin's side on the Computer, which `ke-connect` runs in its own process:
a Kabuki root Actor that asks the Host API for what it needs of Connect, keeping its own data in its
own Std Tables (SQLite on the Computer, IndexedDB in fake mode), exposing the
Plugin's API, its MCP, or both, as much of each as the Plugin chooses.
_Avoid_: engine, backend, daemon, Computer side, Plugin (alone, for the process)

**Plugin Status**:
Where one Plugin on one Computer is, as `ke-connect` reports it: Downloading;
Starting, with the step the Plugin Server says it is on; Ready; or Failed,
with why and its log, whether the Plugin Server said it cannot run or its
process ended. Failed, it stays stopped until the User restarts it from the
App or a new Release arrives; a Plugin never brings down `ke-connect` or
another Plugin. Its latest travels in the Heartbeat, so every Directory
entry carries it. Its log is apart, for the Status Page.
_Avoid_: health, state, readiness, Running, Crashed, Stopped (that is `ke-connect`'s own)

**Enabled Plugin**:
A Plugin the User turned on for one Computer, which that Computer downloads
and runs. Each Computer's Plugins are chosen on their own, never for every
Computer at once.
_Avoid_: installed, active, global plugin

**Plugin API**:
The Effect RPC a Plugin Server exposes, declared in its Plugin Contract,
called by its Plugin UI over a Link and by another Plugin that imports the
Contract.
_Avoid_: backend, endpoint

**Plugin MCP**:
The MCP a Plugin Server exposes for agents. For now only an agent Connect
itself runs, such as KE Code's or `bot`'s, may call it.
_Avoid_: tools server, agent API

**Directory**:
Every Computer of the User, with its tunnel URL and Key and whether it can be
reached now, and each one's Enabled Plugins at their Release, with their
Status and the URL of each one's API and MCP. A Plugin Server asks for it
through the Host API and gets it again whenever it changes; this Computer is
in it too, marked as itself.
_Avoid_: registry, context, catalog, world

**Host API**:
The Effect RPC `ke-connect` serves to each Plugin Server it runs, on a socket
of that Plugin's own: `Self`, this Computer and this Plugin, and `Directory`.
The only way a Plugin learns anything outside itself; a Plugin that needs
nothing of it, such as `todos`, never calls it.
_Avoid_: Connect API, Computer API (that is the App's), control socket

**Plugin Fake**:
A Fake a Plugin brings, in its `fake` door, for one Edge of its Plugin Server
such as its disk or a process it runs. In fake mode the real Plugin Server,
its API and its MCP run in the tab on these; no `ke-connect` runs. A Plugin
API or MCP is never faked whole.
_Avoid_: mock plugin, fake Computer, fake Plugin Server, stub

**Plugin UI**:
A Plugin's own screens: one root Kabuki Page at `/plugins/<name>` in the
App, built into the App with it and loaded only when first opened. A Plugin
may have none. It is handed every Computer the Plugin is enabled on and
decides itself what to do with more than one: show them side by side, or
ask the User to pick one, and where to remember the pick.
_Avoid_: frontend, plugin page, micro-frontend

**Status Page**:
The page the App draws the same way for every Plugin on a Computer, at
`/computers/<id>/plugins/<name>`: whether it runs, crashed or is missing
something, its log, restart, and enable or disable, all but the last over
the Computer API.
All a Plugin with no Plugin UI shows.
_Avoid_: fallback page, admin page

**Independent Plugins**:
Each Computer's Plugin knows only its own data; Connect never copies one
Computer's Plugin data to another. A Plugin UI that shows several Computers
asks each one and joins the answers itself.
_Avoid_: replicated, synced, shared plugin

**Catalog**:
Every Plugin Connect Cloud offers, each at its latest Release.
_Avoid_: registry, store, marketplace

**Release Log**:
A Plugin's `releases.json`, kept in git: the sha256 of each of its Releases
in order, the latest last, each with one line on what changed. Only
`pnpm release:plugin <name> "<summary>"` adds to it, and CI refuses a
Plugin Server whose build is not its latest.
_Avoid_: releases list, changelog, manifest

**Release**:
One build of a Plugin Server, one self-contained `.mjs` named by its
sha256, which each Computer that runs the Plugin downloads from Connect Cloud
as soon as it is enabled, and runs at once. The App opens a Plugin only on a
Computer running its latest Release, so a Computer behind shows it as
updating until its next Heartbeat.
_Avoid_: version, bundle

### bot

**Bot**:
The Plugin for chatting with Claude Code on one of the User's Computers,
which may use the Plugin MCPs the User picks for each Chat, on any of their
Computers. Its Plugin UI lists the Chats of every Computer running it.
_Avoid_: KE Bot, assistant, agent (that is Claude Code), chatbot

**Chat**:
One conversation with Claude Code in `bot`, kept on the Computer it runs on,
with the MCPs picked for it. Kept in memory for now: a restart of `bot` loses
every Chat. A `Session` in its Plugin API.
_Avoid_: thread, conversation, Claude session (that is Claude Code's own id)
