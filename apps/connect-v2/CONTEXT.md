# Connect V2

Reach your own Computers from anywhere, and run apps on them.

## Language

**Cloud**:
What runs on Cloudflare. It introduces the Server and the Hub to each other, and keeps what the User chose. Always the newest version.
_Avoid_: backend, server

**Launcher**:
The CLI the User installs from npm. It signs in, downloads the Server and keeps it running. It has its own version.
_Avoid_: agent, runtime, installer

**Server**:
Connect's half on a Computer. It makes the Computer reachable, runs each app's server and answers the Hub. An app's own is always "the app's server".
_Avoid_: CLI (that is the Launcher), daemon, core

**Hub**:
Connect's half in front of the User. It shows Computers, manages apps, and shows each app's ui inside it.
_Avoid_: frontend, dashboard

**Connect**:
The Server and the Hub together, as one version the User chooses.

**App**:
Something the User adds to Connect, as one version: a ui, and a server if it needs one.
_Avoid_: plug-in, plugin, extension

**Computer**:
A machine of the User's running the Launcher.
_Avoid_: device, node, connection

**Contract**:
Everything one part lets another ask of it. It belongs to the part that answers.

**Host**:
The contract an app uses to ask the place it runs in: the Server's for the app's server, the Hub's for its ui.

**Api**:
The contract a screen uses to ask its own server: the Hub asks the Server, and an app's ui asks the app's server.

**Provides** and **Depends on**:
A part provides its own contract, and depends on the contracts of others that it calls.

**Chosen**:
The version the User picked, kept by Cloud. Every Computer moves to it.
_Avoid_: target, desired, pinned

**Release**:
A version that may be chosen or installed, with why it was made. Kept in a `release.json`.
