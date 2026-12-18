# @kestack/connect-app-todos

Keeps a list of what there is to do, as the first Connect app

## Big picture

The smallest whole app: a `server/` that runs on a Computer, a `ui/` that shows
inside the [Connect UI](../../connect/ui/README.md), and the `contract/` between
them, which nobody else may use.

For now each half only says what it is and asks the others the same. The words are in
[CONTEXT.md](../../CONTEXT.md), and the rules in [AGENTS.md](../../AGENTS.md).

## Usage

### Run its UI alone

```sh
pnpm -F @kestack/connect-app-todos dev
```

- The Connect UI and its own server are fakes, so it needs nothing running.

### Run it for real

- It runs inside Connect: see
  [`connect/ui`](../../connect/ui/README.md#run-all-of-connect-for-real). Its
  server listens on `localhost:14504` and its UI on `localhost:14505`.
