# Connect

Connect lets one person reach their own Computers from any of their
Devices, and use the Plugins those Computers run. It has two parts: the CLI
on each Computer, and Cloud, which serves the Hub and the Cloud API.

These are the words Connect uses from ADR 0036 on; an old word is listed
under _Avoid_. The CLI's own words are in [cli/CONTEXT.md](cli/CONTEXT.md) and Cloud's in
[cloud/CONTEXT.md](cloud/CONTEXT.md); decisions are in [docs/adr/](docs/adr/).

## Language

### The parts

**User**:
The one person a Computer belongs to: only they, signed in, reach it.
_Avoid_: owner, member, customer

**Computer**:
A machine the User has set up the CLI on, so it can be reached from
anywhere, listed by its name, such as Ada-MacBook. A second CLI on the same
machine, as a developer runs one, is another Computer.
_Avoid_: Connection, host, server, machine, device

**CLI**:
The program that makes a machine a Computer, run as `ke-connect`: it signs
in, opens the Tunnel, sends the Heartbeat and runs the Computer's Plugins.
Toward its Plugins it is only a broker: it passes each call to the right one
and knows nothing of their data.
_Avoid_: ke-connect (in prose), Connect CLI (inside Connect), runtime, daemon, agent

**Cloud**:
Everything at `connect.kishore.app`: the Hub and the Cloud API, shipped as
one. It knows the User's Computers, how to reach each, their Collection and
which Plugins each Computer runs.
_Avoid_: Connect Cloud (inside Connect), backend, control plane, server

**Hub**:
What the User opens on any Device to use their Plugins: signing in, picking
an Account, a tab for each Plugin with its Plugin UI inside, and Computers,
where they set up their Computers, see how each Plugin is on each, and turn
it on or off. Part of Cloud, never a Plugin: it works before the User has
any Computer.
_Avoid_: App, Connect App, client, portal, dashboard, frontend

**Device**:
Where the Hub is open: a browser, or a Shell on a phone or a desktop. It
holds everything else, and keeps what is set for it alone, such as its
theme. A Computer is a Device too when the Hub is open on it.
_Avoid_: client, browser (in prose), session

**Account**:
Who is signed in to the Hub on a Device, out of the accounts signed in
there, and everything of theirs the Hub knows. Switching to another account
starts all of it again.
_Avoid_: user (in this sense), profile, workspace

### Talking

**Heartbeat**:
What the CLI sends Cloud every 15 seconds, and at once when something
changes: where its Computer can be reached and the Status of each of its
Plugins. Cloud's answer says which Plugins the Computer runs, at which
Version, and where every other Computer of the User is.
_Avoid_: Report, check-in, ping, poll

**Cloud API**:
Everything Cloud answers under `/rpc`: the Heartbeat, which only the CLI
calls; the Hub's calls; and a Plugin UI's one call, asking where its Plugin
runs and with which Plugin key. A Plugin UI may never make the Hub's calls.
_Avoid_: Reach API, App API (as separate words), backend

**Computer API**:
What the CLI serves on its Tunnel, behind the Key: to the Hub, about the
Computer itself (each Plugin's Status and log, restarting one, the
Computer's name), and every call to one of its Plugins.
_Avoid_: control socket (that is local only), Connect API, tunnel API, Link

**Host API**:
What the CLI serves its Plugin Servers on the Computer, knowing each by its
token: setting its Status, and the Directory. The only way a Plugin learns
anything outside itself.
_Avoid_: Connect API, Computer API (that is the Hub's)

**Directory**:
Every Computer of the User, whether it can be reached now and how, and the
Plugins each runs, with their Status. A Plugin Server reads it from the Host
API and a Plugin UI from the Cloud API, to work across Computers.
_Avoid_: context, catalog, world

**Tunnel**:
The Cloudflare tunnel to a Computer's local port, through which everything
else reaches it.
_Avoid_: proxy, gateway

**Address**:
A Computer's Tunnel URL and its current Key: how it is reached.
_Avoid_: endpoint, location

**Key**:
The secret every call to a Computer carries, new on every start and every
hour. Only the Hub holds it.
_Avoid_: token, password

**Plugin key**:
What a Plugin UI calls its Plugin with in place of the Key, made by Cloud
from the Key: it opens only its own Plugin and the Plugins it uses.
_Avoid_: page key, sub-key, token

**Reachable**:
A Computer Cloud has heard from in the last 45 seconds, with an Address.
_Avoid_: online, up, alive, health

**Minimum CLI**:
The oldest CLI Cloud answers; an older one is told to update and stops.
_Avoid_: Minimum Connect, required version

### Plugins

**Plugin**:
One piece of functionality, made of a Plugin Server and, optionally, a
Plugin UI, that runs at most once on each Computer. One that works across
several Computers, or keeps several separate sets of its data, does so
itself: Connect knows no copies of a Plugin and never moves data between
Computers.
_Avoid_: App, Instance, Local Plugin, module, extension, Shell Plugin (that is the monorepo's)

**Collection**:
Every Plugin one User has, kept by Cloud and seen only by them: the
Official Plugins and the ones they Uploaded. Their Computers run Plugins
from it, and every Plugin UI loads from it. Each Plugin in it is on or off
by default, and the User turns it on or off for each Computer.
_Avoid_: Library, registry, catalog, store, marketplace

**Official Plugin**:
A Plugin Connect itself puts in every User's Collection. It updates on
every Computer as soon as a new Version is out.
_Avoid_: built-in plugin, core plugin, catalog plugin

**Upload**:
Putting a Plugin the User built into their own Collection, as its newest
Version, which then reaches their Computers as an Official Plugin's does.
Cloud refuses a Version whose tables cannot read what any earlier Version
stored, unless the User forces it; a forced Version starts its tables
afresh, and each Computer sets the old database aside, never deleting it.
On a Computer one of Yours is known by `<name>--<owner tag>`, so it never
shares data with an Official Plugin that takes its name.
The User lists what they Uploaded and deletes any of it, from the CLI or the
Hub. Deleting stops it everywhere and keeps its data on each Computer.
_Avoid_: publish (kept for the Marketplace), release, add, install

**Version**:
One build of a Plugin, its Plugin Server and Plugin UI, named by its hash
and checked by it wherever it is read. A Plugin only moves forward: there is
no going back to an older Version.
_Avoid_: Release, Package, bundle, build, artifact

**Version Log**:
An Official Plugin's list of its Versions, kept in git, the newest last, each
with what changed and the Minimum CLI it needs. CI refuses a build that is
not its newest.
_Avoid_: Release Log, changelog, manifest

**Third-party Plugin**:
A Plugin someone other than the User and Connect made. None can be had yet.
One only ever runs in Docker, and moves to a new Version only when the User
accepts it.
_Avoid_: custom plugin, external plugin, community plugin

**Marketplace**:
Where Users will share Plugins with one another: not designed yet, and
apart from the Collection.
_Avoid_: store, registry, catalog

### Inside a Plugin

**Plugin Contract**:
What a Plugin is, running nothing, so its Plugin UI, its Plugin Server and
other Plugins may all import it: its name and what it is about, its Plugin
API, and its Plugin MCP's tools.
_Avoid_: Plugin Definition, manifest, spec

**Plugin Server**:
A Plugin's running side on a Computer: a server on the address the CLI
gives it, serving its Plugin API, its Plugin MCP and its Assets, and keeping
its data in the folder it is given. It never knows whether it runs as a
process or in Docker.
_Avoid_: engine, backend, daemon, Plugin (alone, for the process)

**Plugin UI**:
A Plugin's own screens, as many as it likes, on its own subdomain, with its
own storage. The Hub shows it in the Plugin's tab, and it also opens alone.
It reads the Directory and reaches its Plugin Server on any Computer, and
decides itself how to show more than one.
_Avoid_: page, frontend, micro-frontend

**Plugin API**:
The Effect RPC a Plugin Server serves, declared in its Plugin Contract, for
its Plugin UI and for other Plugins.
_Avoid_: backend, endpoint

**Plugin MCP**:
The MCP a Plugin Server serves for agents on the User's Computers.
_Avoid_: tools server, agent API

**Plugin data**:
A Plugin's own folder on a Computer, kept across every Version and after the
Plugin is turned off or deleted. It is the Plugin's alone: the CLI never
reads or changes it, but for moving each Plugin's old `default` folder up
into the Plugin's own folder once, and how the Plugin keeps it safe is the
Plugin's job.
_Avoid_: storage, cache, Instance data

**Assets**:
The files a Plugin keeps in the `assets` folder of its Plugin data, served
to anyone with the URL, so nothing sensitive goes there.
_Avoid_: Plugin Assets, static files, uploads, media

**Asset Ref**:
The path that names one Asset for good, without the Tunnel in it, so saved
data keeps it as it is; the Tunnel URL goes in front only to show it.
_Avoid_: asset URL, asset path, link

**Runner**:
How the CLI starts a Plugin Server: Process, `node` on the Computer, or
Docker. A Third-party Plugin runs only in Docker.
_Avoid_: driver, executor, sandbox

**Status**:
Where a Plugin is on one Computer: Starting, Ready, Failed with why, or
Stopped by the User, as the CLI sees it, with a line and a colour the
Plugin sets itself, such as "Downloading 40%". Failed stays until the User
restarts it or a new Version arrives.
_Avoid_: Plugin Status, Status Line, health, Running, Crashed

**Fake**:
What a Plugin brings for one thing outside it, such as a disk or a program,
so its real Plugin Server runs in a browser tab for development and tests.
_Avoid_: Plugin Fake, mock, stub

**Developing a Plugin**:
Building and trying a Plugin before Uploading it: not designed yet.
_Avoid_: Local Plugin, dev folder
