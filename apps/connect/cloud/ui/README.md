# @kestack/connect-cloud-ui

Shows your Computers and your Apps, and which Computer runs which

## Big picture

Half of Cloud; [`cloud/server`](../server/README.md) is the other, and both go
live together, always the newest. It signs in with the browser's account, asks
Cloud what should run, and keeps a connection open to every Computer that is
online, to hear what does.

The Computers tab is one page: the User's Computers, their Apps, and adding and
updating both. Each App on the list also has its own tab. How it is designed is
in [DESIGN.md](DESIGN.md).

```
src/actor-cloud-ui/            signs in and out
└── children/
    ├── actor-connections/     a connection to each online Computer; reads Cloud again while one is missing
    ├── actor-files/           the files Apps keep on this device, fetched with the App closed too
    └── actor-tabs/            the screens: Computers, and each open App
```

The words are in [CONTEXT.md](../../CONTEXT.md), and the rules in
[AGENTS.md](../../AGENTS.md).

## Usage

### Run it alone

```sh
pnpm -F @kestack/connect-cloud-ui dev:fake
```

- It needs nothing running: the real Cloud, and a real Launcher and Connect
  server on each Computer, run in the page over a fake network. Only the
  computers around them are fake: each one's sign-in, folder and downloads,
  and starting Connect.
- There are two Computers, each a Machine of the fake world: `ada-macbook`
  (Launcher `10.0.0.2`, Connect `10.0.0.3`) and `ada-mini` (`10.0.0.4`,
  `10.0.0.5`). Each Computer's Fakes are named for it, such as
  `ada-mini.signIn`, whose `SignInElsewhere` signs Ada in on that Computer.
- Its Scenes, in DevTools, play signing in and out, with no Computer, one or
  two, adding, updating and removing Apps, stopping, starting and removing a
  Computer, opening an App, keeping a file from it, a Computer or Cloud going
  away, a full device and a slow network. The controls `Cut`,
  `Restore`, `HoldAnswers` and `LetAnswersGo` on `net` take `cloud.test` or
  an address above; `Crash` and `BreakEveryStart` are on each Computer's
  `connectProcess`.
- Cloud offers two Apps: Todos, and Notes, which has a button for everything
  Connect offers an App. `published`'s `PublishTodos`, `PublishNotes` and
  `PublishConnect` add a newer version, shown on **Reload** or when the page is
  looked at again; `newBuild`'s `PublishPage` adds a newer build of the page.
- It has no Service Worker, so it does not open offline. Cut `cloud.test` and
  the Computers to see Connect without a network.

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
- Sign-in goes through the Auth Worker, started once for the whole machine
  with `pnpm -F auth-worker dev`.
- The Launcher asks you to sign in once, then downloads the Connect server
  from Cloud and starts it. Locally the Connect server opens no tunnel: its
  address is its own `http://127.0.0.1:<port>`.
