# @kestack/connect-launcher

Signs a Computer in, and keeps the Connect server on it up to date

## Big picture

The one part a User installs by hand, so it stays small and its contract never
breaks. It asks Cloud, and answers the Connect server, through
[`contracts/`](../contracts/README.md).

For now it only says what it is and asks Cloud the same. The words are in
[CONTEXT.md](../CONTEXT.md), and the rules in [AGENTS.md](../AGENTS.md).

## Usage

### Run it

```sh
pnpm -F @kestack/connect-cloud dev
pnpm -F @kestack/connect-launcher dev
```

- It listens on `localhost:14501`, and says so once it has reached Cloud. Until
  then it asks again every 2 seconds.
