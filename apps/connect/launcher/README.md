# @kestack/connect

Signs a Computer in, and keeps the Connect server on it up to date

## Big picture

The one part a User installs by hand, so it stays small and its contract never
breaks. `npx @kestack/connect` signs the Computer in and turns on a program in
the background. That program asks Cloud which Connect the User chose, downloads
it, starts it, keeps it running and tells Cloud how it is doing.

```
src/
├── commands/             what a person types: connect, status, stop
├── actor-launcher/       the sign-in, and which Connect to download and run
│   └── children/
│       └── actor-connect/  that Connect: started, and kept running
├── rpc/for-connect-server/  answers the Connect it started
├── services/             Cloud, this Computer and the process
└── accounts.ts           the sign-in, kept by auth-toolkit
```

It is a Kabuki app with no screen, on
[`cli-platform`](../../../platform/cli-platform/README.md), which gives it its
folder, its downloads and its place in the background. Why it behaves as it
does is in [AGENTS.md](../AGENTS.md), and the words are in
[CONTEXT.md](../CONTEXT.md).

## Install

Nothing to install: `npx` runs it. It needs Node 24 or newer, on macOS or
Linux.

## Usage

### Run Connect on this computer

```sh
npx @kestack/connect
npx @kestack/connect status
npx @kestack/connect stop
```

- The first signs you in and keeps Connect running in the background, from now
  on and each time you log in. Run it again to update the Launcher.
- `status` says how Connect is doing, and `stop` turns it off.
- `--foreground` keeps it in this window instead, until Ctrl+C.
- `--env` picks another Connect, such as `staging`.

### Run it alone

```sh
pnpm -F @kestack/connect dev
```

- Cloud, the sign-in, the downloads and Connect itself are fakes inside it.
- Its Stories, in DevTools, play everything that can go wrong. No real Connect
  runs, so "Connect is ready" is a Message to send by hand.

### Run it for real

```sh
pnpm -F @kestack/connect-cloud dev:test
AUTH_URL=http://localhost:14500 pnpm -F @kestack/connect dev:real
```

- It stays in this window, and Ctrl+C stops it and its Connect.
- With Cloud's real `dev`, leave `AUTH_URL` out, and sign in with an account of
  `auth.kishore.computer`.
- It keeps its files in the `local` environment's folder, apart from a Connect
  in use.

### Test it on a computer

```sh
pnpm -F @kestack/connect test:e2e
pnpm -F @kestack/connect test:linux
```

- `test:e2e` turns the built Launcher on in this computer's background, against
  the test Cloud: it signs in, updates, and survives crashes, a broken Connect
  and Cloud being away. It removes everything at the end.
- `test:linux` does the same on Linux, in Docker.
