# @kestack/connect-ui

Shows your Computers, and says hello to each one that is online

## Big picture

Half of Connect; [`connect/server`](../server/README.md) is the other, and both
are one version. It signs in with the browser's account, asks Cloud which
Computers are yours, and opens a WebSocket to each online one with the address
and key Cloud gives it.

For now it calls one thing on each Computer, `Hello`, and shows the answer.
The words are in [CONTEXT.md](../../CONTEXT.md), and the rules in
[AGENTS.md](../../AGENTS.md).

## Usage

### Run it alone

```sh
pnpm -F @kestack/connect-ui dev
```

- It needs nothing running: the real Cloud, Launcher and Connect server run
  in the page, over a fake network. Only the computer around them is fake:
  the sign-in, the Launcher's folder and downloads, and starting Connect.
- Its Scenes, in DevTools, play signing in on the Computer and here, Connect
  crashing and starting again, the Computer or Cloud going away, a slow
  network, and every start breaking. The controls `Cut`, `Restore`,
  `HoldAnswers` and `LetAnswersGo` on `net` take `cloud.test` or the
  Computer's `10.0.0.3`; `Crash` and `BreakEveryStart` are on
  `connectProcess`.

### Run all of Connect for real

```sh
pnpm -F auth-worker dev
pnpm -F @kestack/connect-cloud dev
pnpm -F @kestack/connect dev:real
pnpm -F @kestack/connect-ui dev:real
```

- Each stays running, so give each its own terminal, then open
  `https://connect.kishore.computer`.
- The Launcher asks you to sign in once, then downloads the Connect server
  from Cloud and starts it. Locally the Connect server opens no tunnel: its
  address is its own `http://127.0.0.1:<port>`.
- The UI reaches Cloud through its own `/cloud` path, so the sign-in cookie
  goes with each call.
