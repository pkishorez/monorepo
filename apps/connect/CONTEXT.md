# Connect

Reach your own Computers from anywhere, and run apps on them.

## Language

**Cloud**:
The website: the Cloud server and the Cloud UI, which always go live together and are always the newest. Said of what other parts ask, it means the Cloud server.

**Cloud server**:
Cloud's half on Cloudflare. It introduces the Connect server and the Cloud UI to each other, and keeps what the User chose.
_Avoid_: backend, server

**Launcher**:
The CLI the User installs from npm. It signs in, downloads the Connect server and keeps it running. It has its own version.
_Avoid_: agent, runtime, installer

**Connect server**:
Connect on a Computer. It makes the Computer reachable, runs each app's server and answers the Cloud UI.
_Avoid_: Server alone, CLI (that is the Launcher), daemon, core

**Cloud UI**:
Cloud's half in front of the User. It shows Computers, manages apps, and shows each app's UI inside it.
_Avoid_: Hub, UI alone, frontend, dashboard

**Connect**:
The Connect server, as one version the User chooses. It has no UI of its own. Also the name of the whole product.

**App**:
Something the User adds to Connect, as one version of three files: `app.json`, `server.mjs` and `ui.mjs`. Only official Apps, from this repo, for now.
_Avoid_: plug-in, plugin, extension

**App server** and **App UI**:
An App's two halves. The App server is a program the Connect server starts on each Computer the App runs on, and the App UI shows in a sandboxed frame inside the Cloud UI. They talk directly, through the Computer's address, at `/apps/<id>`.
_Avoid_: backend and frontend, app process

**Connect SDK**:
`@kestack/connect-sdk`, the one package an App imports: it defines each half, runs it, and builds the three files. It carries Connect's two contracts for Apps inside it.
_Avoid_: framework, runtime

**Needs**:
The version of each Connect contract an App was built with, written into its `app.json` by the build. An App runs only on a Connect whose provides fit them.
_Avoid_: requires, peer

**Catalog**:
Every App version Cloud keeps, read from R2. A version is published once and never changed.
_Avoid_: store, marketplace, registry

**Pass**:
What the Connect server gives an App server when it starts it, in `APP_PASS`, to ask for its `Setup`. One App, one start; never the Computer's key.
_Avoid_: token, secret

**Key** of an App:
What the App server asks of every caller, made fresh at each start and sent in `Setup`. The App UI gets it through `AppServer`. It stays the same until the App stops.
_Avoid_: password, token

**Left behind**:
An App's data folder on a Computer where the App no longer runs. It is kept until the User chooses "Delete data".
_Avoid_: orphaned, stale

**Add to new Computers**:
An App's `onNewComputers`: the App runs on a Computer that is not yet in its list, such as one that signs in later.
_Avoid_: default, auto-install

**Computer**:
A machine of the User's running the Launcher.
_Avoid_: device, node, connection

**Contract**:
Everything one part lets one other part ask of it. Named for both: `cloud-server/for-launcher` is what Cloud answers the Launcher.
_Avoid_: host, api

**About**:
The call every contract holds, and that never changes: the name and the description of the part that answers, and the version of the contract.
_Avoid_: health, ping

**Compatible**:
What a caller and a provider are when the provider still answers everything the caller was built with. If not, one of them is too old.
_Avoid_: fit, match

**Guest list**:
The packages that may import a contract: the one that answers it and the one that asks. Monoverse refuses the rest.

**Provides** and **Depends on**:
A part provides the contracts it answers, and depends on the contracts it asks by.

**Chosen**:
The one record of what the User picked, kept by Cloud and written whole by `Choose`: the version of Connect, and each App with its version, its Computers turned on or off, and whether to add it to new Computers, with a revision that counts each write. A `Choose` names the revision it was made from, and is refused when Cloud holds a newer one. Every Computer moves to it.
_Avoid_: target, desired, pinned, installed

**Version** of a contract:
One entry in its `versions.json`: what it changes and what it breaks. A minor breaks nobody, a major does.
_Avoid_: release

**Live**:
What production's Cloud publishes at `/contracts.json`. Every new version is counted from it.
