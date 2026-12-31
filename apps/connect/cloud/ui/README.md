# @kestack/connect-cloud-ui

The page Connect opens in: signs you in, and shows the Connect your account is on

## Big picture

Half of Cloud; [`cloud/server`](../server/README.md) is the other, and both go
live together, always the newest. It signs in and out, keeps the accounts on this
device, and asks Cloud which release each is on. Then it downloads that
release's [Connect UI](../../connect/ui/README.md), checks its SHA-256, keeps it
to open offline, and gives it the whole page. Until a first Computer signs in
there is no release, and it says how to connect one.

So this package stays small and knows nothing of Apps. The Connect UI asks it,
over a MessagePort, for the three things only the page can do: sign a call to
Cloud, change accounts, and check whether the release changed, which reloads the
page. When a Connect UI does not open, this page offers **Update Connect**.
When Connect itself is broken it offers **Reset Connect**, so nobody is stuck.

Reset is offered only when nothing else explains it: the Connect UI crashed, or
it asked this page what the page doesn't know before it could open. A network,
a download or a Cloud that fails is never enough. It moves the User to the
newest release, then deletes what Connect keeps on this device, then reloads the
page. If Cloud can't be reached, nothing is deleted.

The Service Worker downloads a new version of this page behind the one that is
open, which goes on as it was. The next page to open or reload finds it there and
switches at once, and every other open tab reloads into it with it. A version
that did not download whole is never used.

A version that downloaded whole and is broken can leave a device stuck, with no
way to ask for the next. Then raise `reset` in [vite.config.ts](vite.config.ts) and
deploy the fix: each device clears what this site keeps on it, once, and opens
again still signed in. See
[ADR 0064](../../../../foundation/kabuki/docs/adr/0064-a-reset-number-starts-every-device-afresh.md).

```
src/
├── actor-cloud-ui/                   signs in and out, and changes accounts
│   ├── view/landing/                 the page before anyone is signed in, and Connect opening after it, with its globe
│   └── children/actor-connect-screen/    one account's Connect: the first Computer, then its UI, and a way out when that breaks
├── rpc/for-connect-ui/               answers what the Connect UI asks
├── services/
│   ├── cloud/                        asks Cloud, and signs what the Connect UI asks it
│   ├── connect-ui-code/              keeps the Connect UI's file, checked
│   ├── connect-ui-page/              runs that file over the page
│   └── page/                         reloads the page, into its newer build when there is one
└── replica/                          the release each account is on, kept to open offline
```

Right after a sign-in, the globe and its phone show how far along Connect is, and
open into it. Any other time, one loader covers the whole page while it opens,
updates or reloads. Both let go once the Connect UI says `Screen.Ready`. One that
has not said so after 30 seconds counts as not started, and the page says so; that
is longer than Connect itself waits for Cloud.

A Connect UI from before `Screen.Ready` says it by drawing `aria-busy="false"`. That
is still taken, and can go once no account is on one.

The build draws the same cover into `index.html`, so a reload has no blank moment, and
the iOS and Android splash screens look the same.

How the globe is drawn is in [docs/globe.md](docs/globe.md).

Whoever is signed out leaves nothing on this device, as
[AGENTS.md](../../AGENTS.md#what-the-device-keeps) says. The words are in [CONTEXT.md](../../CONTEXT.md), and the rules in
[AGENTS.md](../../AGENTS.md).

## Usage

### Run it alone

```sh
pnpm -F @kestack/connect-cloud-ui dev:fake
```

The real page and the real Cloud server run in one page. The sign-in, the network
line to Cloud and the downloads are Fakes, and so is Connect: a pretend page that
says **Connect opens here** and asks what the real one asks, over the same port.

- `src/world.ts` puts the Fakes of `src/fakes/`, the Scenes and the Moves together.
- Scenes and Moves are in each Actor's `scenes/` and `moves/`.
- `pnpm test` plays every one in Chrome, at phone and desktop size, and keeps a
  picture of each in `fake/dist/scenes/pictures/`.

### Run all of Connect for real

The repo's [workbench.ts](../../../../workbench.ts) says how: each part, Auth included, how it is built and
run, and the env it is given. DevTools' Workbench runs it.

- The parts run as they ship: the Launcher from its one file, and this UI as
  the static files `build` makes. There is no `dev` for this UI.
- It is a PWA from `@kestack/kabuki/pwa`, so it opens offline. The worker
  answers every page with `_shell.html`, a copy of `index.html`, and never
  keeps anything under `/cloud/`.
- `VITE_AUTH_URL` and `VITE_CLOUD_URL` are baked in by `build`.
  `VITE_CLOUD_URL` is Cloud's whole address, or a path of this site that
  Cloud answers, such as `/cloud`.
- `STAGE` says which icons `build` gives it: any but `prod` has the ones in
  `icons/staging`. Nothing else differs from production.
- In the iOS and Android apps `VITE_CLOUD_URL_FOR_APPS` takes its place, as a
  page there has no site of its own: it is always Cloud's whole address. Cloud
  answers those two apps, and no other site.
- Sign-in goes through the Auth Worker, started once for the whole machine
  with `pnpm -F auth-worker dev`.
- The Launcher asks you to sign in once, then downloads the Connect server
  from Cloud and starts it. In the Workbench portless gives the
  Connect server an `https` address, which Safari needs.

### The iOS and Android apps

`ios/` and `android/` carry this UI as `build` makes it, and take each newer
one from its site by themselves. An app keeps the icon it was built with:
`LOOK=staging` to `xcodebuild`, or `-Plook=staging` to `gradlew`, gives it
staging's. [app.config.ts](app.config.ts) names them, and
`@kestack/mobile-platform` keeps them up to date with it. Sign-in opens the
system's own sheet, and downloads go on in the background.

With Auth, Cloud and this UI running in the Workbench, on the iOS simulator:

```sh
at=feat-one.monorepo.kishore.computer
VITE_AUTH_URL=https://auth.$at VITE_CLOUD_URL=/cloud \
  VITE_CLOUD_URL_FOR_APPS=https://cloud-server.connect.$at \
  pnpm -F @kestack/connect-cloud-ui build
SHELL_URL=https://cloud-ui.connect.$at pnpm -F @kestack/connect-cloud-ui sync:mobile
pnpm -F @kestack/connect-cloud-ui build:ios
xcrun simctl keychain booted add-root-cert ~/.portless/ca.pem
xcrun simctl install booted apps/connect/cloud/ui/ios/build/Build/Products/Debug-iphonesimulator/App.app
```

- `at` is what `workbench_apps` shows after `auth.`.
- The simulator shares this Mac's network. An Android emulator does not, and
  Android refuses plain `http`, so there it needs a Cloud that is deployed.
- Raise `build` in `app.config.ts` for a change to `ios/`, `android/` or a
  plugin's native code. A change to the UI needs no new build.
