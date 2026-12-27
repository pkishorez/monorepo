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
page. When a Connect UI does not open, this page offers **Update Connect**, so
nobody is stuck on a broken one.

```
src/
├── actor-cloud-ui/                   signs in and out, and changes accounts
│   └── children/actor-connect-ui/    one account's Connect: the first Computer, then its UI, and a way out when that breaks
├── rpc/for-connect-ui/               answers what the Connect UI asks
├── services/
│   ├── cloud/                        asks Cloud, and signs what the Connect UI asks it
│   ├── connect-ui-code/              keeps the Connect UI's file, checked
│   ├── connect-ui-page/              runs that file over the page
│   └── page/                         reloads the page, into its newer build when there is one
├── replica/                          the release each account is on, kept to open offline
└── world.ts                          the fake world, for `dev:fake` and the Scenes
```

Whoever is signed out leaves nothing on this device, as
[AGENTS.md](../../AGENTS.md#what-the-device-keeps) says. The words are in [CONTEXT.md](../../CONTEXT.md), and the rules in
[AGENTS.md](../../AGENTS.md).

## Usage

### Run it alone

```sh
pnpm -F @kestack/connect-cloud-ui dev:fake
```

- It runs the real Cloud in the page over a fake network, and shows a stand-in
  for the Connect UI with a button for each thing it may ask.
- `elsewhere`'s `ConnectComputer` signs a first Computer in, and its `Update`
  updates from another device. `published`'s `PublishConnect` offers a newer
  release, and `page` counts the reloads. `Cut` and `Restore` on `net` take
  `cloud.test` away and back.
- To see Computers and Apps, run the
  [Connect UI](../../connect/ui/README.md#run-it-alone) alone instead.

### Run all of Connect for real

The repo's [workbench.ts](../../../../workbench.ts) says how: each part, Auth included, how it is built and
run, and the env it is given. DevTools' Workbench runs it.

- The parts run as they ship: the Launcher from its one file, and this UI as
  the static files `build` makes. There is no `dev` for this UI, only
  `dev:fake`.
- It is a PWA from `@kestack/kabuki/pwa`, so it opens offline. The worker
  answers every page with `_shell.html`, a copy of `index.html`, and never
  keeps anything under `/cloud/`.
- `VITE_AUTH_URL` and `VITE_CLOUD_URL` are baked in by `build`.
  `VITE_CLOUD_URL` is Cloud's whole address, or a path of this site that
  Cloud answers, such as `/cloud`.
- In the iOS and Android apps `VITE_CLOUD_URL_FOR_APPS` takes its place, as a
  page there has no site of its own: it is always Cloud's whole address. Cloud
  answers those two apps, and no other site.
- Sign-in goes through the Auth Worker, started once for the whole machine
  with `pnpm -F auth-worker dev`.
- The Launcher asks you to sign in once, then downloads the Connect server
  from Cloud and starts it. Locally the Connect server opens no tunnel: its
  address is its own `http://127.0.0.1:<port>`.

### The iOS and Android apps

`ios/` and `android/` carry this UI as `build` makes it, and take each newer
one from its site by themselves. [app.config.ts](app.config.ts) names them, and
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
