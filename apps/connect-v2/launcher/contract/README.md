# @kestack/connect-v2-launcher-contract

What the Server may ask the Launcher that runs it

## Big picture

It runs over a private line between the two programs, and must never break: a
new Server has to run on every Launcher already installed. The words are in [CONTEXT.md](../../CONTEXT.md), and the rules for
changing a contract in [AGENTS.md](../../AGENTS.md).

## Install

Private to this monorepo: add `"@kestack/connect-v2-launcher-contract": "workspace:*"`.

- `effect`: a contract is an Effect RPC group.

## Exports

### `@kestack/connect-v2-launcher-contract/server`

| Export              | What it does                                                                     |
| ------------------- | -------------------------------------------------------------------------------- |
| `LauncherForServer` | The sign-in `Token`, the `Place` to keep things, and `Check` for a newer Server. |
| `Refused`           | The error of a call that was not carried out, with why, to show the User.        |

## Usage

### Ask over any Transport

```ts
const client = yield * RpcClient.make(LauncherForServer);
```

- After a change, write its release, as in
  [`release/`](../../release/README.md), or CI fails.
