# @kestack/connect-ui

Shows your Computers and your apps, and each app inside it

## Big picture

Half of Connect; [`connect/server`](../server/README.md) is the other, and both
are one version. It asks Cloud and the Connect server, and answers each app's UI
over a `MessagePort` the app's frame hands it.

For now it shows what it is, what each part it asks says, and the Todos app.
The words are in
[CONTEXT.md](../../CONTEXT.md), and the rules in [AGENTS.md](../../AGENTS.md).

## Usage

### Run it alone

```sh
pnpm -F @kestack/connect-ui dev
```

- Cloud and the Connect server are fakes, so it needs nothing running. Its
  DevTools can make either stop answering.

### Run all of Connect for real

```sh
pnpm -F @kestack/connect-cloud dev
pnpm -F @kestack/connect-launcher dev
pnpm -F @kestack/connect-server dev:real
pnpm -F @kestack/connect-app-todos dev:server
pnpm -F @kestack/connect-app-todos dev:real
pnpm -F @kestack/connect-ui dev:real
```

- Each stays running, so give each its own terminal, then open
  `localhost:14503`.
- The order does not matter: each part asks again until the other answers.
