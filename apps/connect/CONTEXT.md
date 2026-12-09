# Connect

Connect lets one person reach their own Computers from any of their devices,
and use the Plugins those Computers run. It has two parts: `ke-connect` on
each Computer, and Connect Cloud, which holds the App and the Cloud API. Each
part's own words are in [cli/CONTEXT.md](cli/CONTEXT.md) and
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
reports to Connect Cloud and runs the Computer's Instances. Toward its
Plugins it is only a broker: it passes each call to the right Instance and
knows nothing of their data.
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
Instances: Report Now, every Instance's Status as it changes, one Instance's
log, restarting one Instance, and the Computer's name. Never `stop`, which only the
control socket on the Computer itself answers.
_Avoid_: control socket (that is local only), Connect API, tunnel API

**Link**:
An open line from a caller, a Plugin UI or another Plugin, to one Instance
on one Computer, at `/plugins/<plugin>/<instance>/<sha256>/rpc` or `/mcp` on
its tunnel, made by the caller from a Directory URL and Key. The sha256 is
the Release the caller was built for; an Instance running another does not
answer it.
_Avoid_: connection, session, socket

**Account Settings**:
What the User sets once, kept in Connect Cloud: their Computers, the
Instances each runs, and which of each one's own Plugins are Trusted.
Instances are added and deleted, and Plugins trusted, only in the App.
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
One piece of functionality a Computer offers: a Plugin Server and,
optionally, a Plugin UI. An official one is ours, in the Catalog, and runs
on any Computer of the Account; a Local Plugin is one Computer's own. Each
ships as a Package. Ours are one package each,
`apps/connect/plugins/<name>/`, with the doors `api` and `server`, `ui`
when it has a page, and `fake` when it has Edges, and, when official, its
Release Log.
_Avoid_: app, module, extension, integration

**Plugin Contract**:
What a Plugin is, running nothing, so its UI, its Server, its Fake and other
Plugins may all import it: its name and what it is about, its Plugin API,
and its Plugin MCP's tools if it has any.
_Avoid_: Plugin Definition (a Definition is Kabuki's Shape and Build), manifest, spec

**Plugin Server**:
A Plugin's running side: a server on the address `ke-connect` gives it,
exposing the Plugin's API, its MCP, or both, as much of each as the Plugin
chooses, and its Plugin Assets, and keeping its data in the folder it is
given. It knows five things, `PLUGIN_LISTEN`, `PLUGIN_DATA`,
`PLUGIN_ASSETS`, `CONNECT_URL` and `CONNECT_TOKEN`, and nothing of whether
it runs as a process or in Docker. Shipped as `server.mjs` in its
Package; one Plugin Server runs per Instance.
_Avoid_: engine, backend, daemon, Computer side, Plugin (alone, for the process)

**Plugin Assets**:
The files an Instance keeps in the `assets` folder inside its data folder,
served to anyone with the URL: no Key, any origin, typed by their name, with
byte ranges so a video seeks. Public by design, so nothing sensitive goes
there. A Plugin names one by its Asset Ref, never by a URL.
_Avoid_: static files, uploads, public folder, media

**Asset Ref**:
The path that names one Plugin Asset for good,
`/plugin-assets/<computer id>/<plugin>/<instance>/<file>`. It never names
the tunnel, so an API, an MCP or saved data keep it as it is, and it stays
true across restarts; the App puts the Computer's tunnel URL in front only
to draw it, with `resolveAsset`, and draws nothing while the Computer cannot
be reached.
_Avoid_: asset URL (that is the ref with the tunnel in front), asset path, link

**Instance**:
One Plugin running on one Computer under a name, with its own Runner, data
folder and Status. Enabling a Plugin adds its Instance `default`; the User
adds more, stops, starts and deletes them, only in the App. A name is
unique within its Plugin on its Computer. Deleting an Instance keeps its
data, so adding one of the same name again finds it.
_Avoid_: copy, replica, deployment, Enabled Plugin

**Runner**:
How `ke-connect` starts an Instance, as the User picks for it: Process,
`node` on the Computer, or Docker, a container thrown away when it stops,
with the Instance's data folder mounted in. An Instance on Docker where
Docker is not available is Failed, never run as a process instead.
_Avoid_: driver, executor, backend, sandbox

**Plugin Status**:
Where one Instance is, as `ke-connect` reports it: Preparing, getting its
Release and its Runner ready; Starting, with the last line the Plugin Server
set; Ready, once it listens, with the line and kind it sets after that;
Failed, with why and its log, whether the Plugin Server said it cannot run,
its process or container ended, or it was not ready within a minute; or
Stopped by the User. The lifecycle is `ke-connect`'s; the line is the
Plugin's, any text it likes, with a kind, success, warning or danger, that
colours a Ready Instance's dot. Failed, it stays stopped until the User
restarts it from the App or a new Release arrives; an Instance never brings
down `ke-connect` or another Instance. Its latest travels in the Heartbeat,
so every Directory entry carries it. Its log is apart, for the Status Page.
_Avoid_: health, state, readiness, Running, Crashed

**Plugin API**:
The Effect RPC a Plugin Server exposes, declared in its Plugin Contract,
called by its Plugin UI over a Link and by another Plugin that imports the
Contract.
_Avoid_: backend, endpoint

**Plugin MCP**:
The MCP a Plugin Server exposes for agents. For now only an agent Connect
itself runs, such as `code`'s or `bot`'s, may call it.
_Avoid_: tools server, agent API

**Status Line**:
What a Plugin Server says it is doing, at any time, with
`Plugin.status(text, kind)`: "Opening its to-dos", "Downloading 40%",
"GitHub is down". Its kind, success unless said, colours the dot once the
Instance is Ready: green, amber or red. Becoming Ready clears a success
line set while starting; a warning or danger stays.
_Avoid_: progress, health, message

**Directory**:
Every Computer of the User, with its tunnel URL and Key and whether it can be
reached now, and each one's Instances at their Release, with their Status and
the URL of each one's API and MCP. A Plugin Server asks for it through the
Host API and gets it again whenever it changes; this Computer is in it too,
marked as itself.
_Avoid_: context, catalog, world

**Host API**:
What `ke-connect` serves its Plugin Servers, over HTTP at `CONNECT_URL`,
knowing each caller by its `CONNECT_TOKEN`: `SetStatus`, how the Instance
is, and `Directory`, a stream. The only way a Plugin learns anything outside
itself, or tells `ke-connect` anything; a Plugin that needs no Directory,
such as `todos`, only sets its Status.
_Avoid_: Connect API, Computer API (that is the App's), control socket

**Plugin Fake**:
A Fake a Plugin brings, in its `fake` door, for one Edge of its Plugin Server
such as its disk or a process it runs. In fake mode the real Plugin Server,
its API and its MCP run in the tab on these; no `ke-connect` runs. A Plugin
API or MCP is never faked whole.
_Avoid_: mock plugin, fake Computer, fake Plugin Server, stub

**Plugin UI**:
A Plugin's own screens: its page, `ui.mjs` and `ui.css` for component mode
and `ui.html` for iframe mode, in its Package, which PluginHost loads by the
Package's hash and draws at `/plugins/<name>`, each screen a URL inside it,
`?at=<path>`. A Plugin may have none. An official one reads every Computer
of the Account and its Instances on each as data, reaches its own Plugin API
on any of them, and decides itself what to do with more than one: show them
side by side, or let the User pick one. A Local Plugin's reaches only its
own Instance. All it knows of the App comes through `ConnectUiHost`; Back is the
router's, and opening a Status Page is the move the App lends it.
_Avoid_: frontend, plugin page, micro-frontend

**Package**:
A Plugin as it ships: `plugin.json` and the files it names by sha256,
`server.mjs`, and `ui.mjs`, `ui.css` and `ui.html` when it has a page,
built by `connect-plugin build`. Named by the sha256 of its `plugin.json`,
its hash, so one hash names every file, and each file is checked against
its sha256 wherever it is read
([ADR 0033](docs/adr/0033-a-plugin-ships-as-a-package-from-one-of-two-registries.md)).
_Avoid_: bundle, release file, build, artifact

**Cloud registry**:
Every official Plugin's Package, kept by Connect Cloud in R2 and served to
anyone: the Registry API at `/registry/rpc`, a stream of Listings, and each
file at `/registry/packages/<hash>/<file>`. Each deploy publishes every
official Plugin's latest Release and keeps only its latest and previous.
_Avoid_: CDN, store, bucket (that is where it is kept)

**Computer registry**:
One Computer's own Packages, `registry/<name>/` in its folder, answering
the same Registry API as the Cloud registry on that Computer's tunnel,
behind the Key. The App reaches it directly; each Local Plugin it runs is
reported to Connect Cloud in the Heartbeat, so its page can find it. `ke-connect plugin add`, which takes a folder or the URL of
a `plugin.json`, is how a Plugin gets there, from anywhere.
_Avoid_: custom folder, local registry

**Local Plugin**:
A Plugin in one Computer's registry rather than the Catalog, such as one a
User makes for themselves. `ke-connect` runs it as `<name>/default` and
reports its title, what it uses and its files; a name an official Plugin
has is refused. The App
lists it in the rail from that Computer's registry, at
`/plugins/<name>?on=<computer>`, and draws it in iframe mode until the User
trusts it.
_Avoid_: Custom Plugin, third-party plugin, user plugin, extension

**PluginHost**:
Where the App draws every Plugin's page, and where the App's Kabuki tree
ends: an official Plugin's from the Cloud registry, over every Computer; a
Local Plugin's from its Computer registry. It mounts a page in component
mode or iframe mode as its trust allows. The page draws everything below it,
its own Kabuki tree included, which is not in the App's DevTools.
_Avoid_: plugin frame, loader, micro-frontend host

**Component mode**:
A page drawn in the App's own page: `ui.mjs` imported from a `blob:` URL,
with React, Kabuki, Effect and the rest of the shared modules lent by the
App, so there is one of each, and `ui.css` added beside it. Every official
Plugin's and every Trusted one's. Its page can reach all the App can.
_Avoid_: native mode, inline, built-in

**Iframe mode**:
A page drawn as its `ui.html` in a Sandbox: every Local Plugin's until the
User trusts it.
_Avoid_: embed, frame mode

**Sandbox**:
The iframe the App draws a page in, in iframe mode: an opaque origin with no
storage, no network but the App, and no way to reach the App's page. It
reaches the App only through the Sandbox API and its own Plugin API, each an
Effect RPC over a `MessagePort`
([ADR 0032](docs/adr/0032-a-custom-plugin-runs-in-a-sandbox.md)).
_Avoid_: frame (the App Shell's word), webview, embed

**Trusted**:
A Local Plugin the User lets the App draw in component mode, as it draws an
official one, instead of a Sandbox: its page can then reach all the App
can. Kept in Account Settings by Computer and Plugin name, and set only in
the App with the Cloud API's `Trust`; a Computer can never say its own
Plugin is Trusted.
_Avoid_: allowed, verified, safe

**Sandbox API**:
What the App serves a Plugin's page, in a Sandbox or in its own page: where
the page is and the theme, as a stream, and navigating, a toast, a question
in the App's own dialog, copying and opening a web address. In a Sandbox its
other port is relayed, unread, to the Plugin's own server.
_Avoid_: host API (that is `ke-connect`'s to a Plugin Server), bridge, postMessage API

**Status Page**:
The page the App draws the same way for every Instance, at
`/computers/<id>/plugins/<plugin>/<instance>`: whether it runs, crashed or is
missing something, its log, restart, and stop, start or delete, all but
the last three over the Computer API.
All a Plugin with no Plugin UI shows; one with a Plugin UI is opened from
it at its root page.
_Avoid_: fallback page, admin page

**Independent Plugins**:
Each Instance knows only its own data; Connect never copies one Instance's
data to another, on the same Computer or another. A Plugin UI that shows
several Instances asks each one and joins the answers itself.
_Avoid_: replicated, synced, shared plugin

**Catalog**:
Every official Plugin Connect Cloud offers, each at its latest Release, read
from its Release Log; their Packages are in the Cloud registry.
_Avoid_: store, marketplace

**Release Log**:
A Plugin's `releases.json`, kept in git, in the shape the `ReleaseLog`
Schema defines: the Plugin's name and whether it is enabled by default, then
each of its Releases in order, the latest last, each with its sha256, one
line on what changed, its `minConnect`, what the Plugin is about and whether
it has an MCP. Only `pnpm release:plugin <name> "<line>"` adds to it, and CI
refuses a Package whose build is not its latest.
_Avoid_: releases list, changelog, manifest

**Release**:
One build of an official Plugin, its Package, named by the sha256 of its
`plugin.json`, which each Computer with an Instance of the Plugin fetches
from the Cloud registry and runs at once, unless its `ke-connect` is
older than the Release's `minConnect`. The App opens a Plugin only on an Instance running
its latest Release, so an Instance behind shows as updating until its next
Heartbeat.
_Avoid_: version, bundle, release file

### bot

**Bot**:
The Plugin for automations: chatting with Claude Code on one of the User's
Computers, which may use the web (search, and reading pages) and the Plugin
MCPs the User picks for each Chat, on any of their Computers, and later
running on a schedule. Not for coding in a folder; that is Code. Its Plugin
UI lists the Chats of every Instance of it.
_Avoid_: KE Bot, assistant, agent (that is Claude Code), chatbot

**Chat**:
One conversation with Claude Code in `bot`, kept by the Instance it runs on,
with whether it may use the web, the Instances whose MCPs it may use, its
title and its last activity.
Kept in the Instance's data folder with its Messages, so it survives a
restart; the User renames and deletes it.
_Avoid_: thread, conversation, session, Claude session (that is Claude Code's own id)

### code

**Code**:
The Plugin for real coding work: running a Coding Harness in a Project on
one of the User's Computers, as Sessions. Its Plugin UI lists the Sessions
of every Instance of it. The successor of the Code app.
_Avoid_: KE Code, Code app (the one it replaces), IDE, bot (that is for automations)

**Project**:
A folder on one Computer that the User opened in Code, and every Session
started in it, in its main folder or in one of its worktrees.
_Avoid_: repo, workspace, folder (alone)

**Session**:
One piece of coding work in `code`: a Coding Harness running in a Project,
on the main folder or a worktree, with its Raw Records, model, title and
whether it is Settled. Kept by the Instance it runs on.
_Avoid_: chat (that is Bot's), thread, conversation, Session (the Web Platform's, per Account)

**Fork**:
A Session started from another at one of its turns, sharing everything
before it without copying it, and going its own way after.
_Avoid_: branch (that is git's), copy, clone

**Aside**:
A side question the User asks while a Session works, answered from what
the Session knows so far, kept in its transcript and marked as unseen by
the Coding Harness: it never changes what the Session does next.
_Avoid_: Btw (the old mode it replaces), side chat, note

**Coding Harness**:
An agent program on a Computer that Code drives through ai-toolkit: Claude
Code, Codex or Antigravity. None is enabled until the User enables it on
that Computer; the model picker offers only enabled ones.
_Avoid_: agent (alone), provider, model (that is what a harness runs), backend

**Raw Record**:
One record exactly as a Coding Harness gave it, kept in the Instance's
SQLite, never changed. The truth of a Session; nothing a harness said is
lost.
_Avoid_: event, log, transcript, message (that is its projection)

**Projection**:
The Messages the UI draws, made from a Session's Raw Records each time they
are read, by the projector of the harness that wrote them. Never stored.
_Avoid_: view model, transcript, cache

**Settled**:
A Session put away as finished, out of the list of active ones but kept
whole; sending to it again un-settles it.
_Avoid_: archived, closed, done, deleted
