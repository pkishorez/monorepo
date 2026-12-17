# Connect

Connect lets one person use their own Computers from anywhere, and the
Plugins those Computers run. Everything goes through one Cloudflare Worker.

These are the words Connect uses; an old word is listed under _Avoid_.
The CLI's own words are in [cli/CONTEXT.md](cli/CONTEXT.md), Cloud's in
[cloud/CONTEXT.md](cloud/CONTEXT.md) and the Hub's in
[hub/CONTEXT.md](hub/CONTEXT.md). Decisions are in [docs/adr/](docs/adr/).

## Language

### What the User sees

The User sees two words, **Computers** and **Apps**, and a **Chat** in
every App. Inside Connect, in code and docs, an App is a **Plugin**.

**User**:
The one person a Computer belongs to. Only they, signed in, reach it.
_Avoid_: owner, member, customer

**Computer**:
A machine the User has set up the CLI on, listed by its name, such as
Ada-MacBook. A second CLI on the same machine is another Computer.
_Avoid_: Connection, host, server, machine, device

**Plugin**:
One piece of work a Computer runs, such as todos: its tables, its actions
and its UI. It runs at most once on each Computer. The Hub and the User call
it an App.
_Avoid_: App (in code and docs), Instance, module, extension, Shell Plugin (that is the monorepo's)

**Bot**:
The official `bot` Plugin, removed: a Chat in each App does its work (ADR
0063). `mayCall` and `pluginCaller` still know the Bot caller, so a `bot`
built before cannot reach more than it did.
_Avoid_: agent (for the Plugin), assistant

### Three boxes

**Browser**:
Where the User works: the Hub and each Plugin UI.
_Avoid_: Device, client, frontend

**Cloud**:
One Cloudflare Worker and its D1 database. It knows the User's Computers,
their Plugin list, and how to reach each Computer. Every call between the
other two boxes passes through it.
_Avoid_: Connect Cloud (inside Connect), backend, control plane, second Worker, pages Worker

**Computer box**:
A Computer: the CLI and the Plugin processes it runs.
_Avoid_: runtime, daemon

**CLI**:
The program that makes a machine a Computer, run as `ke-connect`. It signs
in, opens the Tunnel, sends the Heartbeat, and runs the Plugins Cloud lists.
It knows nothing of a Plugin's data. It comes in two parts: the Launcher and
the Runtime.
_Avoid_: ke-connect (in prose), daemon, agent

**Launcher**:
What `npm i -g @kestack/connect` installs: plain Node with no dependencies,
which never has to change. At each start it asks Cloud for the newest Runtime
(`GET /rpc/cli/latest`, frozen in `cli-latest.snapshot.json`), keeps it, and
runs it with every argument. Offline, it runs the one it kept.
_Avoid_: installer, wrapper, shim

**Runtime**:
One build of the CLI's code, bundled with every dependency that can be
bundled, archived and named by the sha256 of its archive; its Version is the first 12
characters. A deploy builds it with `ke-connect releases --cli` and ships it
beside the Official Plugins' archives. The Launcher keeps each under the
CLI's cache, in `runtimes/<version>/`, with what `npm ci` installs beside it
from the lockfile in its archive, so its sha256 pins every dependency, and
which one each Computer runs in `current/<name>.json`: `{ runtime, previous }`.
A Runtime is **ready**, and tells its Launcher so, once Cloud has answered its
first Heartbeat, or, for any other command, once its code has loaded.
When it exits with 75 the Launcher starts the newest; when a new one crashes
before it is ready, the Launcher goes back to `previous`, unless Cloud's
Generations no longer match that one's. One stopped by a signal is kept.
_Avoid_: daemon, binary, the CLI (for one build of it)

**Hub**:
Cloud's own screens at `connect.<zone>`: Computers, a tab per Plugin with
its Plugin UI in a Frame, and Settings. It is the Host of every Frame. It
works before the User has any Computer.
_Avoid_: App, Connect App, portal, dashboard

**Shell**:
Connect's iOS and Android app, `shell/`: it installs the Hub and each
Plugin UI as Local pages and serves them (ADR 0061).
_Avoid_: native app (in code), wrapper, Shell Plugin (that is the monorepo's)

### Three lines

Nothing talks except along these three lines. The Browser never learns a
Tunnel URL or a key.

**You line**:
The Browser to Cloud. Only the Hub calls it, with the sign-in cookie on the
web or a Device's token in the Shell; a Plugin UI never does, the Hub calls
for it (ADR 0067).
_Avoid_: Cloud API (as a separate thing), Reach API

**Heartbeat**:
The Computer to Cloud, every 5 minutes and at once when something changes or
Cloud asks for one, proved by the Computer Key. It reports the Tunnel URL and each Plugin's
Status. The answer says which Plugins to run, from which Source and at which
Version, and carries each Plugin's Credential.
_Avoid_: Report, check-in, ping, poll

**Forward**:
Cloud to a Computer, through the Tunnel, signed by Cloud. The CLI refuses
anything unsigned.
_Avoid_: Computer API, Link, direct call

**Live line**:
A Forward that stays open: the CLI tells what it reports of a Plugin now, and
again on each change. An app follows its own Plugin, the Hub all of them, so
neither asks Cloud over and over. A Computer whose live line is open is
online, whatever its last Heartbeat said (ADR 0058).
_Avoid_: polling, subscription, socket, event stream

**Computer Key**:
The secret one Computer and Cloud share: the CLI makes it, sends it in every
Heartbeat, and rotates it; Cloud signs each Forward to that Computer with it.
Only the CLI and Cloud hold it (ADR 0041).
_Avoid_: Key (alone: that is an API key), Plugin key, token

**Tunnel**:
The Cloudflare tunnel to the CLI's local port. Only Cloud calls it.
_Avoid_: proxy, gateway, Address

**Generation**:
The number a frozen contract carries, raised only when it breaks. The only
gate between versions: nobody types a minimum. The CLI must send the
Generations it was built with in every Heartbeat's `ke-connect-contracts`
header; Cloud compares them with its own. A Plugin's `plugin.json` must name
the Generations it was built against (`contracts`), and the CLI runs it only
on the same Host API.
_Avoid_: contract version, protocol version, Minimum CLI, `minCli`

**Outdated**:
A Computer whose CLI sends no Generations, as every CLI from before them, or
another Heartbeat Generation than Cloud's. Cloud answers its Heartbeat 426
with one line telling the User to run `npm i -g @kestack/connect@latest`,
and the Hub shows it as Update required with that command.
_Avoid_: below the Minimum CLI

**Update**:
What the User taps on a Computer in the Hub when Cloud holds a newer CLI or
newer Plugins than it runs. Nothing switches until then, but a CLI that
starts takes the newest. The Hub sends it to Cloud, Cloud to the Computer
as the **update call** (`/plugins/connect/update/`, frozen in
`update.snapshot.json`): the CLI switches each Plugin to its newest Release,
and, when the CLI itself is behind, stops and exits with 75 so its Launcher
starts the newest Runtime.
_Avoid_: upgrade, auto-update, sync

**Update required**:
A Computer whose Generations differ from Cloud's on a contract it uses, or
one Plugin whose actions Generation differs from its newest Release. Cloud
refuses its calls, all but the update call, until the User taps Update.
_Avoid_: broken, incompatible

### One Worker, one origin

`connect.kishore.app/*` (`connect.kestack.dev` on staging,
`pr<N>-connect.kestack.dev` on a PR stage) serves the Hub,
the Hub's API, the Heartbeat, every Plugin route and `/mcp`. There are no
Plugin subdomains (ADR 0067).

**Plugin route**:
What Cloud serves for one Plugin under `/p/<plugin>/`, for the Hub only:

| Path                         | What it does                                                                                                                          |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `/p/<plugin>/c/<computer>/…` | Forwarded to `/plugins/<plugin>/…` on that Computer: actions, files, `restart` and the Live line, `live`. Signed in, You caller only. |
| `/p/<plugin>/bundle.json`    | The Plugin UI's Bundle, from the online Computer with the newest Version.                                                             |
| `/p/<plugin>/<Bundle file>`  | One file of that Bundle, by its own name: `index.html`, `ui.mjs`, `ui.css`, `assets/icon.svg`.                                        |
| `/p/<plugin>/file/<token>`   | One File, by a File link.                                                                                                             |

_Avoid_: Plugin door, Plugin subdomain, page server

`connect.<zone>/mcp` is the one MCP over every Plugin, for a Chat's Door: each tool is
named `<plugin>__<tool>` (a Plugin's name has no `_`, so the first `__`
splits it), takes a `computer`, and a `computers` tool lists the Computers
with their Plugins. It takes a Plugin's Credential or a Chat credential as
`Authorization: Bearer`, shows each only its own Plugin's tools, and refuses
every web page (ADRs 0045, 0051, 0063). Every tool carries its Risk as
`_meta['connect/risk']`.

**`computer` argument**:
The one argument Cloud adds to every MCP tool: the id of the Computer to
run it on, one of the User's Computers the Plugin is on. Required when there
are several, optional with one; without it the call goes to the only online
Computer.
_Avoid_: host, Target (that is the Computer a Chat is about)

**Own reload**:
A page taking a new build or Version by itself, with no prompt: the Hub
when its service worker has the new build, a Plugin UI when the Host tells
it its Computers serve another Version (`PageUpdate`). Once per build or
Version in a tab session, never offline (ADR 0048). The Hub in the phone app waits
for the background, or for **Restart** in its toast (ADR 0070).
_Avoid_: update prompt, Reload (that is what the User sees for a Restart)

**Offline copy**:
What a device keeps so the Hub or a Plugin UI shows offline: one tree of
caches, Device → Account → Computer → Plugin. Every piece is a disposable
cache, fetched again when lost, and is removed only from a fresh answer,
never while offline (ADR 0047). A Plugin UI keeps it as its Storage mode
allows: nothing past the Frame on the web, SQLite files in OPFS in the Shell
(ADRs 0050, 0067).
_Avoid_: local data, saved data, the Plugin's data (that lives on a Computer)

**Tidy**:
The Hub telling a Plugin UI, over Host RPC, what of its Offline copy to
keep: a **Plan**, `Accounts { keep }` (the accounts still signed in) or
`Computers { account, keep }` (the Computers an account still runs the
Plugin on). The page answers `Tidied`. Its names are frozen, as everything a
Plugin UI keeps is.
_Avoid_: cleanup endpoint, Clear-Site-Data, Tidy page

**Page**:
What the kit draws around every App: its title, the line under it, the
drawer and the message shown when there is nothing to show. `Plugin.ui`'s
`shows` says whether the App shows one Computer or all of them (ADR 0057).
_Avoid_: shell (in a Plugin UI), wrapper, frame (that is the iframe)

**Status line**:
The one line under an app's title. It names the Computer, or counts them,
and says what is wrong when something is.
_Avoid_: banner, notice, subtitle

**About**:
The second tab of a Page's drawer, with no code in the Plugin: the Version
the page runs and whether it is updating, as the Host tells it, and the
Offline copy this device keeps per Computer. Its Clear deletes every
account's Offline copy of that Plugin and reloads. The Hub's Settings →
Device clears only the Hub's own Offline copy.
_Avoid_: About screen, info page, settings (in a Plugin), app storage

### A Plugin's three parts

**Tables**:
The std-toolkit tables a Plugin keeps on each Computer, declared in
`Plugin.define`. A shipped schema version is frozen and has a snapshot.
_Avoid_: storage, store, Collection

**Action**:
One thing a Plugin does, declared once and shared by its UI and server: a
Query or a Mutation, which says its Risk. An action goes to RPC, to MCP or
to both. A stream action is RPC only. A Plugin's actions are additive only
(ADR 0065).
_Avoid_: Plugin API and Plugin MCP (as two separate things), endpoint, tool (alone)

**Plugin UI**:
A Plugin's screen, shown only in a Frame in the Hub's tab for it. It
bundles its own React into one self-starting module, fetches nothing
itself, and reaches the world only through its Host (ADR 0067).
_Avoid_: page (alone), frontend, micro-frontend, standalone app, shared modules

**Plugin folder**:
`plugins/<name>/` in the source, its code under `src/`, with its Skill,
`skill.md`, beside `package.json`:

```
src/plugin.ts    Plugin.define
src/actions.ts   the action signatures, shared by UI and server
src/tables.ts    std-toolkit tables, frozen versions and snapshots
src/server/      Plugin.server(def, { checks, layer, handlers }), thin handlers over a Kabuki tree
src/ui/          the screen, a Kabuki tree, Plugin.ui
src/assets/      files shipped with the Plugin, icon.svg among them
src/migrations/  dated folders, only when needed
```

`plugin.ts`, `actions.ts` and `tables.ts` are the doors `server/` and `ui/`
share; each keeps its tests beside the code they check.
_Avoid_: contract (that is a package)

**Plugin data**:
A Plugin's own folder on a Computer, `plugins/<plugin>/data/`: its database
and its Files. It outlives every Version. The CLI never reads or changes it.
Beside it, in `plugins/<plugin>/`, the CLI keeps `package/` (the running
Release), `agent/` (its Chats and Learnings), `tables/`, `source/` and
`plugin.log` (ADR 0066).
_Avoid_: storage, cache, Instance data

**Files**:
What a Plugin keeps in the `files/` folder of its Plugin data, through
`Plugin.files`, such as downloaded videos. A Plugin UI reads one through
its Host, or shows it by its File link.
_Avoid_: Assets (that is what the Plugin ships), uploads, media

**Assets**:
The files a Plugin ships in its package, such as `icon.svg`.
_Avoid_: Files (that is what it keeps)

**Status**:
Where a Plugin is on one Computer: Starting, Ready, Failed with why, or
Stopped by the User, with a line the Plugin sets itself through
`Plugin.status`, such as "Downloading 40%".
_Avoid_: health, Running, Crashed

**Setup check**:
One thing a Plugin looks for on a Computer before it starts, such as a
program: it gives `true`, or what the User should do. The CLI runs a
Plugin's setup checks before each start and before it takes an update, and
any message makes the Plugin Failed there, or holds the update (ADR 0056).
_Avoid_: need, requirement, prerequisite, Check (that is `ke-connect check`)

**Restart**:
Starting a Plugin fresh on one Computer, its Setup checks first, asked from
the Hub or the Plugin's own page (Host RPC's `Restart`) through the Forward. The User sees **Reload** (ADR 0056).
_Avoid_: retry, Own reload (that is a page taking a new Version)

### Four callers

**Caller**:
Who a call comes from: You, a Plugin, Bot or a Chat. Every call carries one.
_Avoid_: Reach, principal, role

**You**:
The User, through the Hub, for itself or for a Plugin UI it frames. You may
call every Plugin on every Computer you own.

**Plugin caller**:
One Plugin calling itself: its server, with its Credential. It may call
only that Plugin, on any of the User's Computers.
_Avoid_: uses, links, mayReach, Plugin-to-Plugin API

**Bot caller**:
The official `bot` Plugin, through MCP only. It may call every Plugin's MCP.
Cloud grants it only when `plugin.json` says `reach: 'all'` and the Plugin
is the official `bot`; any other Plugin that says `reach: 'all'` is refused.
No `bot` ships now (ADR 0063); the rule stays, as the code keeps it.
_Avoid_: Reach (as a Cloud API), trusted Plugin

**Chat caller**:
A Chat's Door calling its Target with its Chat credential, through MCP only.
It may call only that Plugin's tools, only on the Target (ADR 0063).
_Avoid_: agent caller, Bot

**mayCall**:
The one function that decides whether a Caller may call a Plugin, in
`@kestack/connect-cloud-contract/forward`, tested for every row. No Plugin calls another Plugin.
_Avoid_: mayReach, Trust

**Credential**:
What the CLI hands a Plugin server so it may call its own Plugin on the
User's other Computers. Cloud signs it in the Heartbeat answer, naming the
User, the Computer and the Plugin.
_Avoid_: Plugin key, token, CONNECT_TOKEN (that is the local one)

**Chat credential**:
What Cloud mints into a forwarded `Start`, `Send` or `Respond` so a Chat's
Door may call its Target: it names the User, the Chat's Computer, the Plugin
and the Target, is signed with the Chat Computer's Computer Key, and lasts
30 minutes. Never taken for a Plugin's Credential.
_Avoid_: Chat token, MCP token

### Contracts

Each boundary in Connect is a private package of Schemas and RPC groups,
`contracts/`, that both sides import (ADR 0067):

**Plugin contract**:
`@kestack/connect-plugin-contract`: `Plugin.define`, `Action.*`, a
Package's `plugin.json` and `tables.json`, and the values every side shares.
It imports no other Connect package.
_Avoid_: protocol

**Cloud contract**:
`@kestack/connect-cloud-contract`: what the CLI, Cloud and the Hub say over
the three lines: the Heartbeat, the Forward and `mayCall`, the Live line,
the Hub API, the Release list and the agents line.
_Avoid_: protocol

**Host contract**:
`@kestack/connect-host-contract`: what the Hub and a Plugin UI say in a
Frame: Host RPC and the handshake. It never imports the Cloud contract.
_Avoid_: frame protocol, FrameRpc

### The kit

`@kestack/connect-plugin` has three doors. It bundles the private Plugin
contract, `kit/server` and `kit/ui` behind them.

**Define door**:
`@kestack/connect-plugin`. `Action.query(name, { about?, input?, output,
error?, for? })` declares a Query and `Action.mutation(name, { …, risk })` a
Mutation; `for` is `'rpc'`, `'mcp'` or `'both'` (the default); `about` is
required when it goes to MCP. `Action.stream(name, { input?, output, error?
})` declares a stream, RPC only. `Plugin.define({ name, title, about,
tables, actions, runs?, reach?, takesLinks?, keys?, agents?, files?,
network? })` declares the Plugin and what it asks to use. The types derive
an Effect `RpcGroup` and an `effect/ai` Toolkit from it.
_Avoid_: Plugin Contract, Plugin.answer, Action.make

**Server door**:
`@kestack/connect-plugin/server`. `Plugin.server(def, { checks?, layer?, handlers })`
takes one handler per action; a missing or mistyped one is a type error.
The `layer` is built once at start and closed at stop. Handlers may use the
kit services: `Plugin.table(t)` (declared tables only), `Plugin.files`,
`Plugin.status(line)`, `Plugin.caller` (per call), `Plugin.key(name)`,
a declared Key from `CONNECT_KEY_<NAME>`, and `Plugin.models`, the
Computer's Models list in order, empty when its CLI is too old to say.
`Plugin.test(def, server, { layer?, models? })` runs it in memory and returns
the typed client.
_Avoid_: ConnectServerHost, Host API (for a Plugin's author)

**UI door**:
`@kestack/connect-plugin/ui`. `Plugin.ui(def, App, { shows, collections,
layer? })` mounts the App in its Page once per account, on that account's
own file, and answers Tidy. The App gets its Computers
as Props, `Plugin.One` or `Plugin.All`. `Plugin.collection(name, { plugin,
from: watch })` keeps each Computer's rows on the device; `Replica`, from the
same door, reads them with `Replica.query` and writes with
`Replica.mutation`, optimistically. `Plugin.client(def).on(computer).<action>(…)` calls one
Computer through the Host. `Plugin.layer` gives
an App the same kit in memory, for tests and Stories. `Card.for(action, {
load?, render })` draws a Mutation's Card; `Plugin.ui` takes them in
`cards`.
_Avoid_: page runtime, boot, Directory (in a Plugin UI), tab, version-log

**Frame**:
The iframe in an app's tab that shows its Plugin UI. On the web it is
`sandbox="allow-scripts"` over a document the Hub builds from the Bundle, so
it has no origin, cookie, network or lasting storage of its own; in the Shell
it is the Local page (ADRs 0054, 0067).
_Avoid_: webview, embed, portal, door, Plugin subdomain

**Host**:
The Hub as a Frame sees it: the one thing a Plugin UI talks to. The page
hands the Hub a `MessagePort` (`FrameConnect`) and the two speak Host RPC
over it. The Hub's side is its `Frames` service, the kit's its `Host`
service. The Hub answers a Frame only for its own Plugin and Account.
_Avoid_: parent, bridge, Transport (as the wire)

**Host RPC**:
`HostRpc` in the Host contract: six groups, one job each.
`ComputersRpc` streams the account, the Computers running the Plugin and
the Storage mode; `CallsRpc` calls a Computer's Plugin (`Call`, `Stream`,
`Restart`), its input and answer already encoded; `FilesRpc` reads a File or
gives its File link; `PhoneRpc` is the Phone line; `ChatRpc` is the Chat;
`LifecycleRpc` is the page drawn, immersive, its theme, insets, updates and
Tidy. An action's own error comes back as `CallFailed`, the Hub's as
`HostRefused`.
_Avoid_: FrameRpc, page API

**Storage mode**:
What the Host tells a Plugin UI it may keep: `ephemeral` on the web, where
the kit keeps its Replicas in memory for the Frame's life, or `persistent`
in the Shell, where it keeps them in SQLite on OPFS.
_Avoid_: offline mode, cache mode

**Phone line**:
The `PhoneRpc` group of Host RPC: an app asks to tap, notify, download or
take shared links, and the Hub's `Phone` asks the phone. Outside Connect's
apps the answer is "no phone" (ADR 0052), save that the Hub in an Android
browser still buzzes for a tap.
_Avoid_: bridge (for this), native API

**Local page**:
A Plugin UI the Shell serves from files it installed, at
`kestack-page://<plugin>.kestack-page.invalid/` on iOS or `https://<plugin>.kestack-page.invalid/`
on Android, framed by the Hub the Shell also serves. Like every Frame it
speaks only Host RPC (ADRs 0061, 0067).
_Avoid_: offline page, native page (that is the file it starts from)

**Relay**:
What the Hub does with a Frame's calls, file reads and links: it checks the
Computer is the Account's and runs this Plugin, then forwards them to Cloud
under `/p/<plugin>/…`, signed in as the Account. A Frame never names a path.
_Avoid_: proxy, direct (there is no other way), tunnel (that is the Computer's)

**Bundle**:
One Version of a Plugin UI as data, `/p/<plugin>/bundle.json`: its entry and
files, each with its sha256 and size, at paths relative to that list. On
the web the Hub builds the Frame's document from it; the Shell installs it
as a Local page.
_Avoid_: package (that is what a Computer installs), App code

**Hub bundle**:
The Hub's own Bundle, `/connect/hub-bundle.json` on Cloud: its built files
and its App Shell as `index.html`, with a `version` made from their sha256s.
The Shell installs it as the Local page `hub` and serves it at a Phone
origin; the Hub then updates itself from it (ADR 0061).
_Avoid_: Hub build, Hub release

**Phone origin**:
Where the Shell serves the Hub: `capacitor://kestack-page.invalid` on iOS,
`https://kestack-page.invalid` on Android (`HUB_ORIGINS_ON_PHONE`). Cloud answers the Hub
API, the Live line and the Plugin routes from these with CORS and a Device's
token, never a cookie (ADR 0061).
_Avoid_: app origin, native origin

**Kept file**:
A file `Files.at(computer).keep` copies into the app's OPFS folder for that
Computer, by key, with its record beside it: streamed in a browser,
downloaded by the phone and moved in pieces in Connect's apps.
_Avoid_: offline copy (in the kit), cache

**File link**:
`/p/<plugin>/file/<token>`, a link Cloud signs with its own link key to one
path among a Plugin's Files, for a day at most, read only. A Frame shows a
File as an image, video or audio only by its link; the phone downloads
through it.
_Avoid_: share link, presigned URL

**Shared link**:
A link another app on the phone shares to Connect. It waits on the phone
until an app that `takesLinks` has kept it; the Hub asks "Open in…" which.
_Avoid_: share (alone), intent

**Fake**:
A Layer a Plugin brings for one thing outside it, such as `yt-dlp` or the
network, so tests run with no real outside world.
_Avoid_: mock, stub

### Agents

Every App is agent-first: a Chat over its own actions (ADRs 0063 to 0066).

**Chat**:
One conversation with an agent about one Plugin. It runs on the Computer
that owns its model and is about its Target, both fixed once it starts. It
knows the Skill, this Computer's Learnings and the Plugin's tools, never old
Chats. Kept in `plugins/<plugin>/agent/chats.db` on its Computer.
_Avoid_: conversation, thread, session (that is the provider's), Bot

**Target**:
The Computer whose Plugin a Chat is about: the one the page showed when it
started.
_Avoid_: host, computer argument

**Door**:
The MCP server the CLI opens on `127.0.0.1` for one Chat, with a secret for
it alone. The agent sees only it: the Target's tools, `read_learnings` and
`save_learning`. It lets a Query or a `safe` Mutation through and holds a
`warning` or `danger` one as an Approval.
_Avoid_: gate, proxy

**Approval**:
A call the Door holds until the User answers: the Chat, the call, the tool,
its exact input, its Risk, and `waiting`, `approved` or `declined`. Approve
makes exactly that call once.
_Avoid_: permission, confirm, request

**Card**:
What a Chat shows for an Approval: the Plugin's `render` of the input, with
the kit's buttons. A Card shows; it never edits.
_Avoid_: dialog, prompt, confirm

**Risk**:
How careful an agent must be with an action: `safe` runs at once, `warning`
(it spends time or money) and `danger` (it loses something) wait for a
Card. A Query is `safe`.
_Avoid_: severity, level, destructive (that is the MCP hint)

**Query**:
An action that only reads, given to the agent at once. `readOnlyHint` in
MCP.
_Avoid_: read action, getter

**Mutation**:
An action that changes something, with a Risk. `Replica.mutation` in the
UI door is an optimistic write through one, not this.
_Avoid_: command, write action, changes: true

**Skill**:
`skill.md` at the root of a Plugin's source, shipped in its Package: what
the App is and does, written for an agent.
_Avoid_: prompt, instructions, system prompt

**Learnings**:
`plugins/<plugin>/agent/learnings.md` on a Chat's Computer: what agents
learned about the User's use of that Plugin there, at most about 50 entries,
added with `save_learning`. Personal to that Computer, never synced.
_Avoid_: memory, notes

**Agent**:
A provider on a Computer that runs Chats: `claude`, `codex`, `opencode` or
`antigravity`, found or not, signed in or not, and turned on or off by the
User. Signing in stays in the provider's own CLI.
_Avoid_: harness, model, bot

**Models list**:
One ordered list per Computer of `{ provider, model, effort }`, from the
Agents that are on. The top of the first Computer starts every new Chat; a
Chat's chip changes only that Chat. A Plugin that runs its own agent work
reads it through `Plugin.models` and takes the first entry it can run.
_Avoid_: default model, model settings

**Key**:
An API key a Computer keeps, such as `openrouter`, in its own `secrets.db`,
never backed up and never sent over any RPC; listed by name and last 4. A
Plugin gets only the Keys it declares, as `CONNECT_KEY_<NAME>`.
_Avoid_: secret, token, Computer Key (that is Cloud's)

**Attention**:
What a CLI streams to the Hub: which Plugins have a Chat waiting for an
Approval, or one that ended while it was closed. The Hub shows a dot on the
App's tab.
_Avoid_: notification, badge, unread

**Launcher**:
Where every App's Chat opens, in web-platform's `components/launcher/`:
from the chat button at the end of the Page's header, a sheet half the
page high on a phone, pulled up to fill it, and a panel on the right on a
desktop.
_Avoid_: FAB, floating button

### Sources, publishing and updates

**Source**:
Where a Computer gets a Plugin. Official: Cloud's release list names the
place. A local folder the CLI builds, for a User's own Plugin on that one
Computer. A GitHub address, `github.com/<owner>/<repo>#<plugin>`, still read
for old rows.
_Avoid_: registry, Collection, Upload

**Release list**:
The Official Plugins one Cloud serves, written by its deploy: for each its
name, title, about, note, build time and where its archive is. A dev Cloud
names each Plugin's folder instead. The Hub reads it to offer apps; the
Heartbeat answer carries each Computer its part (ADR 0062).
_Avoid_: registry, marketplace, catalog, releases database

**Release**:
One build of a Plugin on a release list, named by its hash: a sha256 over
every file of its Package. Its archive is `<plugin>-<version>.tgz`, on the
preview itself or, in production, on a GitHub Release tagged
`<plugin>@<version>`.
_Avoid_: Upload, Version Log (as Cloud's), versions.json (in Cloud)

**Release log**:
A Plugin's `releases.json`: each Release's hash, a note saying what changed
and its date, oldest first. `ke-connect release -m "<note>"` adds an entry.
A Plugin that builds to anything but the last entry fails its lint, and
production does not deploy it.
_Avoid_: changelog, changeset (for a Plugin), version bump

**Version**:
The first 12 characters of a Release's hash, or `local-<hash>` for a folder
the CLI built. A Plugin only moves forward.
_Avoid_: semver (for a Plugin), bundle, artifact

**Package**:
What a Release holds: `plugin.json` (name, title, about, `contracts`, reach, its
MCP `tools` each with its Risk and the older `changes` and `confirm`, and
the `permissions` it asks for), `server.mjs`, `ui.mjs` and `ui.css`,
`tables.json`, `skill.md`, and `assets/`. A Computer needs no `node_modules` to run it.
`ui.css` carries every Web Platform theme, and the page follows the theme
the Hub shows, which the Host tells it.
_Avoid_: bundle, artifact

**Plugin list**:
One list per User, kept by Cloud: the Plugins the User added, each on or off
per Computer. A new User's list is empty, and a Computer that registers
starts with every Plugin off. An Official Plugin is added from a Computer's
page in the Hub, to that Computer; a local one with `ke-connect add`. Turned
off on its last Computer, a Plugin leaves the list. Every Computer follows
the list through the Heartbeat answer.
_Avoid_: Collection, Yours, owner tag, Library, catalog

**Official Plugin**:
A Plugin on Cloud's release list, built from Connect's own repository:
`todos` and `library`. Only an Official `bot` would get reach `all` (ADR
0051), and there is none now. Its name is taken: no other Source may use it.
_Avoid_: built-in plugin, core plugin

**Local Plugin**:
A Plugin of the User's own, built from a folder on one Computer and run only
there. Its name starts with `local-`. The Hub shows it as Local. A deploy never
releases one, even from a `local-` folder beside the Official Plugins.
_Avoid_: custom plugin, own plugin, dev plugin

**Plugin commands**:
How the User edits the Plugin list from a Computer: `ke-connect add
<folder>`, for a Local Plugin, `ke-connect remove <plugin>` (with `--delete-data`, the one way
the CLI deletes a Plugin's data, on that Computer only), and `ke-connect
plugins`, which shows the list and how each Plugin runs there. Each reuses
the Computer's Sign-in.
_Avoid_: upload, yours, delete (for taking a Plugin off the list)

**Check**:
`ke-connect check [folder]`, run before a Release: the Plugin's types, its
tests, a build with `ke-connect build`, and its new `tables.json` against
the last build's, or the newest Release's. It says which server and UI
files it built from. It never touches a Computer.
_Avoid_: check:plugins, version:plugin, versions.json

**Update**:
The CLI moving a Plugin to the Release Cloud now lists. It first checks the new
`tables.json` against the ones of every Version it ran on that Computer,
kept beside the Plugin data. If the new tables would
break stored data, the old Version keeps running and the CLI reports why.
_Avoid_: Upload, deploy

**Forced update**:
`ke-connect update <plugin> --force`: takes a Release that would break
stored data. The CLI sets the old database aside, renamed and never
deleted, and the new Version starts its tables afresh.
_Avoid_: reset, wipe, upload --force

**Setting aside**:
Renaming a Plugin's database files beside themselves before a forced
update. Assets and Files stay, and nothing is deleted.
_Avoid_: backup, wipe

### Library

The words of the `library` Plugin, which its own page shows too.

**Item**:
One saved link: a video, or a bookmark of any other page. It is kept by the
Computer it was saved on.
_Avoid_: entry, media

**Up next**:
The items to watch or read now. Done takes one out of it.
_Avoid_: active, inbox, queue (that is for downloads)

**Vault**:
Every item that is not in Up next, by folder.
_Avoid_: archive

**Folder**:
A name on an item. The same name on two Computers, whatever its capitals, is
the same folder; an item without one is Unsorted.
_Avoid_: tag, collection

### Retired words

These name things the rebuild removes. Use the word on the right.

| Retired                               | Now                                               |
| ------------------------------------- | ------------------------------------------------- |
| Collection                            | Plugin list                                       |
| Upload, `ke-connect upload`           | Release, Source                                   |
| Yours, owner tag                      | a Source the User added                           |
| Reach, `/rpc/reach`                   | Caller and mayCall                                |
| Instance                              | Plugin (once per Computer)                        |
| Version Log as Cloud's                | Release                                           |
| Page shell lending, shared modules    | the Plugin UI bundles its own React               |
| `uses`, links, Plugin-to-Plugin API   | none: a Plugin calls only itself; a Chat uses MCP |
| Plugin key, Address, Directory        | Forward, Computer Key, Credential                 |
| Bot, the `bot` Plugin                 | a Chat in every App                               |
| `Action.make`, `changes`, `confirm`   | Query, Mutation, Risk                             |
| Computer API                          | Forward                                           |
| Plugin door, `<plugin>-plugin.<zone>` | Plugin route, `/p/<plugin>/` on the Hub's origin  |
| Standalone app, App manifest          | none: a Plugin UI runs only in a Frame            |
| App code, `/#keep`                    | Bundle, which the Hub builds a Frame from         |
| Tidy page, `/connect/tidy`            | Tidy over Host RPC                                |
| Session, `/connect/computers`         | `ComputersRpc` of Host RPC                        |
| Direct (as a Transport)               | Relay, the only way                               |
| `FrameRpc`, the `protocol` package    | Host RPC; the three contracts                     |
