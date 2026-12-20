# A native app loads the live site; the plugin bridge is its only seam

Status: replaced by [ADR 0027](0027-a-native-app-carries-its-own-bundle.md). Narrowed [ADR 0007](0007-web-is-the-only-platform.md)'s
"a native app is the web app in a native shell" to how the shell gets the
web app, and builds on [ADR 0018](0018-a-device-capability-is-one-effect-service-the-platform-picks-the-code.md).
It was narrowed by [ADR 0022](0022-a-native-app-may-serve-the-site-it-installed.md):
an app that sets `mobile.pages` installs its site instead.

A Capacitor shell can carry a copy of the built site (`webDir`, served
from `capacitor://localhost` or `https://localhost`) or load the deployed
site (`server.url`). A copy is Capacitor's default, but it makes the app a
second kind of web app: another origin, so no shared cookies, and on iOS
no cookies at all on `capacitor://`; no service worker; and every change
waits for a store release, or a live-update system that reinvents what the
service worker already does.

So the shells load the live site, as a browser does: the Capacitor shells
on iOS and Android, and the desktop shell, an Electron window on the same
URL. The page is on the same origin in a browser, the PWA and every shell,
so it is the same app in all of them:

- **Cookies.** The Auth Worker's cookie on the shared domain signs in the
  page and every iframe on another origin under it, with nothing passed
  between them.
- **Updates.** A deploy reaches the apps as it reaches the PWA, through
  the service worker; it keeps the app working offline after its first
  launch. The shell carries one page of its own, shown when the first
  launch finds no network.
- **One seam.** The page reaches native code only through a plugin
  bridge: Capacitor's, which Capacitor gives the live page as it gave the
  bundled one, or the desktop shell's preload script, which gives the
  page `kestackShell` and nothing else of Electron or Node. Each capability is one Effect Service (ADR 0018); an iframe
  asks its parent page, never native code.
- **An app behind the site.** A deploy can need native code an installed
  app lacks. The app's `shell.config.ts` names the build the next shells
  are made with and the oldest one the site works with (`minBuild`), and
  an older app says to update.

What a web view cannot do, a plugin does: Google refuses to sign in inside
one, so a native app signs in through the system's sign-in sheet, and the
desktop app through the system browser
(`@kestack/plugin-auth-session`), each coming back on the app's scheme, and hands its web view a session with a
PKCE-bound code (auth-toolkit's ADR 0025). A file a native download saved
is read through the plugin where the page cannot load it by URL (iOS).

## Considered options

- **Bundle the site and add live updates**: rejected. It keeps a second
  origin with no shared cookies, and a second updater beside the service
  worker.
- **Bundle the site and copy cookies in and out of the shell**: rejected.
  Page code would hold credentials (auth-toolkit's ADR 0019 forbids it),
  and every iframe would need the same.

## Consequences

- **The first launch needs the network.** Every later one works offline.
- **iOS service workers.** On iOS a web view runs a service worker only on
  its App-Bound Domains. The shell lists `kishore.app`, which covers every
  subdomain, and so can navigate only there.
- **Apple's review.** Apple rejects an app that is only a website. These
  apps do what the site cannot (background downloads and sync, the sign-in
  sheet), which is what review looks for.
- **Native changes.** A native change ships through the store and raises
  the site's oldest supported build.
- **The desktop.** The window stays on the site's origin: any other link
  opens in the system browser, only the site's page may call the shell,
  and only the site is granted permissions. Its default session is kept on
  disk, so the service worker, caches and cookies outlive a restart.
