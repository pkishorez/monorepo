# @kestack/connect-cloud-ui

Shows your Apps and your Computers, and opens an App on any of them

## Big picture

Half of Cloud; [`cloud/server`](../server/README.md) is the other, and both go
live together, always the newest. It signs in with the browser's account, asks Cloud which
Computers are yours, and opens a WebSocket to each online one with the address
and key Cloud gives it.

The Apps tab lists every App Cloud offers, with a switch for each Computer,
and opens one on a chosen Computer in a sandboxed frame. The Computers tab
says hello to each Computer and shows its Apps. How Apps work is in
[docs/apps.md](../../docs/apps.md).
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
- Its Scenes, in DevTools, play signing in on a Computer and here, on one
  Computer or two, choosing Todos, opening it, it crashing, deleting its data, Connect crashing and starting again, a Computer or Cloud
  going away, a slow network, and every start breaking. The controls `Cut`,
  `Restore`, `HoldAnswers` and `LetAnswersGo` on `net` take `cloud.test` or
  an address above; `Crash` and `BreakEveryStart` are on each Computer's
  `connectProcess`.
- Each Computer runs Todos in the page when it is chosen; `Crash` on that
  Computer's `processes` takes `todos`. `published`'s `PublishTodos` adds a
  Todos version to the catalog, and `haptics` stands for the device's.
  Todos' UI is drawn in the page, not in a frame.

### Run all of Connect for real

The repo's [workbench.ts](../../../../workbench.ts) says how: each part, Auth included, how it is built and
run, and the env it is given. DevTools' Workbench will run it; it cannot yet.

- The parts run as they ship: the Launcher from its one file, and this UI as
  the static files `build` makes. There is no `dev` for this UI, only
  `dev:fake`.
- `VITE_AUTH_URL` and `VITE_CLOUD_URL` are baked in by `build`.
  `VITE_CLOUD_URL` is Cloud's whole address, or a path of this site that
  Cloud answers, such as `/cloud`.
- Sign-in goes through the Auth Worker, started once for the whole machine
  with `pnpm -F auth-worker dev`.
- The Launcher asks you to sign in once, then downloads the Connect server
  from Cloud and starts it. Locally the Connect server opens no tunnel: its
  address is its own `http://127.0.0.1:<port>`.
