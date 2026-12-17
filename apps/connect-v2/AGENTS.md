# Agent rules for Connect V2

Connect built again from scratch. The old one, in [`connect/`](../connect/), is
there only to read for ideas: never import it, change it or follow its rules.
This file holds only what the
user has decided. Ask before settling anything it does not say.

## Three layers

```
Cloud      runs on Cloudflare, always the newest version
Connect    the CLI on each Computer, and the Hub, its front end
Apps       a server on each Computer, and a page inside the Hub
```

Say "Connect app" or "app", never "plug-in".

- Cloud gives Connect one contract, used by both the CLI and the Hub.
- Connect gives apps two: the server host, for an app's server, and the UI
  host, for its page.
- Each contract is between two neighbours. Cloud breaking Connect does not
  break an app.

## What moves together

- **Connect is one version: its CLI and its Hub.** The User chooses it and
  Cloud keeps the choice. Cloud serves the Hub of that version, and each
  Computer runs the CLI of that version.
- **An app is one version: its page and its server.** It works the same way.
- **The User updates both from Connect's own screens.** Updating one half
  always updates the other.
- **A page never talks to another version of its app.** A Computer that has
  not caught up cannot be used in that app until it has.
- So an app's page and server may change how they speak to each other freely.
- The Hub and every page are kept on the device and open offline.

## Contracts go one way

The layer below asks and the layer above answers, so a contract is one list
of calls. The one thing that travels down is "deliver this call to that app",
and its shape never changes.

- A call removed is a break. A call added is not.
- A choice added to an answer is a break, as an older app cannot read it. A
  choice removed is not. In what a layer asks it is the other way round. To
  avoid the break, add a new call.
- A new field is always optional, even where an older layer would ignore it.
- Both of Connect's contracts count towards its one version, so an app fits
  Connect or it does not.

## Versions and releases

- Every layer has its own `major.minor.patch`, and says which version of the
  layer above it depends on: Todos 1.0.7 depends on Connect `2.4.x`.
- That means Connect 2.4 or any later 2, never 2.3 or 3.0.
- A break is a major, any other change to a contract a minor, anything else a
  patch. Nothing depends on an app, so only its last number moves. A bug in
  what a call does is not a break.
- **Each layer keeps its releases in its own `release.json`**, newest last:
  the version, what it depends on, why, what broke and its contracts' hash.
- **No entry, no release.** Changed code ships when its layer gains an entry.
  Shared code that changed is picked up then.
- **Write only `why`.** [`release/`](release/README.md) works out the rest,
  and CI works it out again. Never type or edit another field.
- **A live entry never changes.** A deploy joins every `release.json` into
  one `releases.json` that Cloud serves as a plain file, and the next change
  is compared with that live file, never with Git history.
- A break in Connect needs a new entry for every app too.
- All of this lives in `release/`. Never write a second version check.

## Never without the user

- Ship a change that breaks a contract.
- Change how versions are worked out, compared or approved, or anything in
  `.github/`.
- Deploy to production, approve a deploy, or act as the user's admin account.

## Not now

Chat, and versions of an app's saved data.
