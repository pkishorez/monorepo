# Connect

Reach your own Computers from anywhere, and run apps on them.

## Language

**Cloud**:
What runs on Cloudflare. It introduces the Connect server and the Connect UI to each other, and keeps what the User chose. Always the newest version.
_Avoid_: backend, server

**Launcher**:
The CLI the User installs from npm. It signs in, downloads the Connect server and keeps it running. It has its own version.
_Avoid_: agent, runtime, installer

**Connect server**:
Connect's half on a Computer. It makes the Computer reachable, runs each app's server and answers the Connect UI.
_Avoid_: Server alone, CLI (that is the Launcher), daemon, core

**Connect UI**:
Connect's half in front of the User. It shows Computers, manages apps, and shows each app's UI inside it.
_Avoid_: Hub, UI alone, frontend, dashboard

**Connect**:
The Connect server and the Connect UI together, as one version the User chooses.

**App**:
Something the User adds to Connect, as one version: an app UI, and an app server if it needs one.
_Avoid_: plug-in, plugin, extension

**App server** and **App UI**:
An app's two halves. The app server runs inside the Connect server, and the app UI shows inside the Connect UI.

**Computer**:
A machine of the User's running the Launcher.
_Avoid_: device, node, connection

**Contract**:
Everything one part lets one other part ask of it. Named for both: `cloud/for-launcher` is what Cloud answers the Launcher.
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
The version the User picked, kept by Cloud. Every Computer moves to it.
_Avoid_: target, desired, pinned

**Version** of a contract:
One entry in its `versions.json`: what it changes, what it breaks, and why. A minor breaks nobody, a major does.
_Avoid_: release

**Live**:
What production's Cloud publishes at `/contracts.json`. Every new version is counted from it.
