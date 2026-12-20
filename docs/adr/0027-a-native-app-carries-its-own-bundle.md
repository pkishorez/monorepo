# A native app carries its own bundle; updates install on top of it

Status: accepted. Replaces [ADR 0019](0019-a-native-app-loads-the-live-site.md)
and [ADR 0022](0022-a-native-app-may-serve-the-site-it-installed.md). The
addresses in [ADR 0023](0023-an-app-and-the-pages-it-serves-are-one-site.md)
stand.
Narrowed by [ADR 0029](0029-one-manifest-and-one-updates-service-on-every-platform.md):
one version at rest, and a failing download goes back to the shipped bundle.

Each native app, on iOS, Android and the desktop, ships with the bundle of
its own entry built in ([ADR 0028](0028-an-app-starts-once-per-platform-and-a-plugin-gives-a-layer-for-each.md)).
It opens complete and offline the first time, before it has ever reached the
network.

**Updates install on top.** Every deploy publishes each platform's newest
bundle on the app's site, with a manifest: every file and its sha256, and
the native build the bundle needs.

- The app checks for a newer bundle, downloads it into its own storage,
  checks every file, and says "Update available · Restart".
- On a restart it runs the newest bundle it holds that its native build can
  run.
- A bundle that needs a newer native build is not installed. The app says to
  update from the store instead.
- The bundle the app shipped with is never replaced. A downloaded bundle that
  fails to start is dropped, and the app goes back to the one before it.

**The app is its own origin.** It serves its bundle itself, at the addresses
in ADR 0023, so it is not on the Shared Cookie Domain. It signs in as a
Device and holds a Sign-in token (auth-toolkit's ADR 0026), and every backend
it calls allows its origin. A native app runs no service worker: its bundle
storage does that job.

## Why

ADR 0019 loaded the live site to keep one origin, the shared cookie and the
service worker. Each of those has since been given up or found elsewhere:

- **The first launch needed the network,** and an app showed nothing
  without it.
- **iOS runs a service worker only on an app's App-Bound Domains,** three at
  most. Connect could not open its pages offline, so ADR 0022 had it install
  its site, downloaded on first launch.
- **Signing in as a Device now exists** (auth-toolkit's ADR 0026), so the
  shared cookie is no longer the only way in.

A bundle built in makes the app complete when it is installed, and one way
to update serves every native app.

## Considered options

- **Load the live site** (ADR 0019): rejected. The first launch needs the
  network, and iOS gives too few service workers.
- **Download the site on first launch** (ADR 0022): rejected. The first
  launch still needs the network, and the app is empty until it is done.
- **Replace the shipped bundle with each update**: rejected. A bad update
  would leave nothing to go back to.
- **Update only through the stores**: rejected. Every change would wait for
  a review.

## Consequences

- The web app and a native app are two origins. They share no cookie and no
  storage, so a person signs in once in each.
- `minBuild` moves from the app's config into each bundle's manifest: a
  bundle says what it needs.
- Every deploy builds and publishes the mobile and desktop bundles beside
  the site.
- An update may change what a page does, never what the app is for. Apple
  allows a downloaded web bundle on those terms; anything more is a store
  release.
- Updating the desktop app itself, the Electron binary, is a separate
  matter, not decided here.
