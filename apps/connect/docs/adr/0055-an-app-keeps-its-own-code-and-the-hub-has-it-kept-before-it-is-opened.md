# An app keeps its own code, and the Hub has it kept before it is opened

> **Status:** replaced by [ADR 0067](./0067-plugins-run-only-in-hub-frames-and-connect-splits-into-packages.md). Browser Plugin frames are sandboxed and ephemeral with no `/#keep` Cache API preloading; native Shells keep bundles via [ADR 0061](./0061-the-phone-app-installs-the-hub-and-every-plugin-page.md).

Replaced by ADR 0061 in Connect's phone apps; it stands for the Browser.

Replaces ADR 0053. Changes how ADR 0047 and ADR 0048 keep `ui.mjs` and
`ui.css`.

An app opened offline because its door's service worker kept its page and
code. Inside the iOS app WebKit allows three service workers in all, so there
the code lay in WebKit's HTTP cache instead (ADR 0053): two ways to keep one
thing. In both, `ui.mjs` and `ui.css` were kept one by one, so a dropped line
could leave two Versions mixed, and an app never opened on a device did not
open offline.

**The page keeps the code, not a worker.** The Cache API is open to a page
without a service worker, and iOS does not limit it. Cloud's page for an app,
the same small page at every door, keeps `ui.mjs` and `ui.css` of one Version
as **one** entry in its own origin's cache, and runs them from there. One
entry is replaced whole or not at all. Nothing crosses origins: each app's
code stays at the app's own address. The page is the same inside the Hub and
opened on its own, so each app is still its own installable web app.

**Only the page itself is kept in two ways.** In a Browser, the door's service
worker keeps it, with the app's assets. Inside the iOS app WebKit's HTTP cache
does, with `stale-while-revalidate`. It is a few KB and hardly changes.

**The Hub has it kept.** For each app with a tab, one at a time, the Hub
frames the app's page out of sight at `/#keep`. The page fetches the Version
its door serves unless it has it, mounts nothing, and answers `Kept` or
`KeepFailed { why }`. The Hub asks as it opens and each time the app's
standing turns to running, as it does after an update. Settings shows "Opens
offline" on an app that answered `Kept`. That is never remembered: asked
offline, the same page answers from what is really on the device.

## Considered options

- **The Hub keeps every app's code and hands it over**: rejected. It works
  within three workers too, but the code would cross origins on each open,
  and the app alone in a Browser would need a second way.
- **The iOS app serves the page from its own files, at an address scheme of
  its own**: rejected. The page would lose its sign-in and the data it keeps
  at its `https` address.
- **All apps at one origin**: rejected. One app could read another's data.

## Consequences

- WebKit may drop the page from its HTTP cache when the phone is short of
  room. The app then needs the network once. Its code and its data stay.
- "Opens offline" is about code. An app never opened on a device has no data
  there yet, and opens empty until it has been online once.
- The code runs from a `blob:` URL, so a bundle cannot load a file relative to
  itself. `ke-connect build` makes one file, and assets are at `/ui/assets/`.
- Where nothing can be kept, as in a private window, the app runs from the
  network each time.
- No new line and no new caller (ADR 0041, ADR 0043). The kit and the Plugins
  are unchanged, so every published Version works.
