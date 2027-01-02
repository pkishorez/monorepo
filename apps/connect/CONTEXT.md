# Connect

Reach your own Computers from anywhere, and run apps on them.

## Language

**Cloud**:
The website: the Cloud server and the Cloud UI, which always go live together and are always the newest. Said of what other parts ask, it means the Cloud server.

**Cloud server**:
Cloud's half on Cloudflare. It introduces Computers to the User's screens, and keeps what the User chose.
_Avoid_: backend, server

**Launcher**:
The CLI the User installs from npm. It signs in, downloads the Connect server and keeps it running. The only part installed by hand.
_Avoid_: agent, runtime, installer

**Connect server**:
Connect on a Computer. It makes the Computer reachable, runs each App's server and answers the Connect UI.
_Avoid_: Server alone, CLI (that is the Launcher), daemon, core

**Cloud UI**:
Cloud's half in front of the User: the page itself. It signs in, keeps the accounts, downloads the Connect UI and shows it. Always the newest.
_Avoid_: Hub, shell, UI alone, frontend, dashboard

**Connect UI**:
Every screen after the sign-in: Computers, Apps and their tabs. It is part of a release, so it changes only when the User updates.
_Avoid_: Cloud UI, UI alone, dashboard

**Connect**:
The Connect server and the Connect UI, always released and updated together. Also the name of the whole product.

**Release**:
One Connect and every official App, built from one commit. It is named by the SHA-256 of what it says, never by a version. A User takes Connect from one release and each App from one, the same on every Computer.
_Avoid_: version, build, catalog

**Update**:
The button that moves to the newest, on every Computer: from Connect, Connect and every official App; from an App, that App alone. It says first what will restart.

**Waiting to update**:
Of a Computer: it still runs another Connect server than the User chose, such as one that was asleep. It catches up by itself.

**App**:
Something the User adds to a Computer: `app.json`, `server.mjs` and `ui.mjs`. An official App is from this repo and comes with a release; any other is a Local App.
_Avoid_: plug-in, plugin, extension

**Local App**:
An App built from a folder on one Computer, for that Computer alone. It has an id, data, a tab and tools of its own, even when its name is another App's.
It is **Not added** while its code lies in `sources/` and it is not one of the Computer's Apps.
_Avoid_: dev App, custom App, sideloaded, your own App

**`sources/`**:
The folder Connect keeps for the code of new Local Apps, one folder each, beside `apps/`. The code of a Local App may also lie anywhere else.
_Avoid_: workspace, projects

**Starter**:
The small App that works which every new Local App begins as. It comes with the SDK.
_Avoid_: template, boilerplate

**Build**:
Making a Local App's three files from its folder, on its Computer. Its last good build is the one in use.
_Avoid_: compile, deploy

**Reload**:
The button that builds a Local App again, then restarts its server and its screens. An official App has **Update** instead.
_Avoid_: rebuild, refresh, restart

**App server** and **App UI**:
An App's two halves. The App server is a program the Connect server starts on each Computer the App runs on, and the App UI shows in a sandboxed frame inside the Connect UI. They talk directly, through the Computer's address, at `/apps/<id>`.
_Avoid_: backend and frontend, app process

**Connect SDK**:
`@kestack/connect-sdk`, the one package an App imports: it defines each half, runs it, and builds the three files. It carries Connect's two contracts for Apps inside it.
_Avoid_: framework, runtime

**Connect number**:
1, 2, 3: which Connect an App was built for. It moves when either contract for Apps does, and the build writes it into `app.json`.
_Avoid_: needs, SDK version

**Pass**:
What the Connect server gives an App server when it starts it, in `APP_PASS`, to ask for its `Setup`. One App, one start; never the Computer's key.
_Avoid_: token, secret

**Key** of an App:
What the App server asks of every caller, made fresh at each start and sent in `Setup`. The App UI gets it through `Computers.Watch`. It stays the same until the App stops.
_Avoid_: password, token

**Tool**:
Something an App lets an AI do or read, from a part of its contract with a description. An AI sees it under its App's name, such as `todos_add_todo`.
_Avoid_: action, command, function

**Left behind**:
An App's data folder on a Computer the App was removed from. A stopped App's data is not left behind. It is kept until the User chooses "Delete data".
_Avoid_: orphaned, stale

**Account** on a Computer:
What the Assistant works with there: a Claude, ChatGPT or other plan the User signed in to, or a key. It has a name, its models, and what is left of its usage. The code calls it an agent.
_Avoid_: harness, bot, profile; agent, on a screen

**Provider**:
Who an account is with, such as Claude, ChatGPT or Grok. A User may have two accounts of one.
_Avoid_: vendor, integration

**Assistant**:
The part of Connect a User asks for anything. An account on one of their Computers does it.
_Avoid_: bot, copilot, AI App

**Chat**:
One conversation with the Assistant. It lives on one Computer, stays with one account, and keeps its own settings.
_Avoid_: thread, session, conversation

**Archive**:
Where a User puts chats they are done with, one for each Computer. A chat there can be read, brought back, or deleted for good.
_Avoid_: trash, history, hidden chats

**Composer**:
Where the User says or types what a chat is asked, with what the chat uses beside it. Each chat has one, and a new chat has one, each with its own unsent words.
_Avoid_: input, text field, prompt box

**Microphone**:
The one thing in Connect that listens. One Composer has it at a time; when another takes it, the words so far stay in the first.
_Avoid_: recorder, voice service, audio

**Favourite**:
A model the User starred: on one Computer, of one account, with how it thinks. Cloud holds them in order, so they are on every device, and a new chat starts with the first of its Computer.
_Avoid_: preset, bookmark, pinned model

**Ask**:
What a chat waits for the User to say: an answer to its agent's questions, or a yes or no to delete something or to add an App. It takes the Composer's place until it is answered.
_Avoid_: permission, approval, confirmation

**Card**:
Things of an App shown in a chat: each by its title, a line and a picture, which opens the App there, or as the App draws them, to change right in the chat.
_Avoid_: widget, embed, preview

**Address**:
What the browser shows for the place the User is at, down to one thing in an App. Opening it again is that place.
_Avoid_: route, URL, deep link

**Memory**:
One sentence every chat on a Computer starts with, because the User asked for it.
_Avoid_: note, preference, instruction

**Primary**:
Of a Computer: the one the Assistant always opens on. The first one connected is, until the User chooses another.
_Avoid_: default, main, used first

**Computer**:
A machine of the User's running the Launcher.
_Avoid_: device, node, connection

**Contract**:
Everything one part lets one other part ask of it. Named for both: `cloud-server/for-launcher` is what Cloud answers the Launcher.
_Avoid_: host, api

**About**:
The call every contract with revisions holds, and that never changes: the name and the description of the part that answers, and the newest revision it answers.
_Avoid_: health, ping

**Compatible**:
What a caller and a provider are when the provider answers everything the caller was built with. If not, the provider is behind: a caller is never too old.
_Avoid_: fit, match

**Guest list**:
The packages that may import a contract: the one that answers it and the one that asks. Monoverse refuses the rest.

**Provides** and **Depends on**:
A part provides the contracts it answers, and depends on the contracts it asks by.

**Stopped**:
Of an App on a Computer: it does not run, and its files and data stay for when it does. Of a Computer: neither Connect nor its Apps run, and it stays signed in.
_Avoid_: disabled, off, paused

**Check in**:
What the Launcher and the Connect server each do to say how they are and hear from Cloud what to run.
_Avoid_: sync, heartbeat, poll

**Revision** of a contract:
One entry in its `revisions.json`: 1, 2, 3. It holds the calls to use, the deprecated ones still answered, and what changed.
_Avoid_: version, major, minor, release

**Deprecated**:
Of a call: it answers whoever was built with it, for ever, and nothing new can use it.
_Avoid_: old, legacy, removed

**Live**:
What the `connect-prod` Git tag holds in `apps/connect/contracts/`. Every new revision is counted from it.
