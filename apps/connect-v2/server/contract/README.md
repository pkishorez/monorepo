# @kestack/connect-v2-server-contract

What an app's server and the Hub may ask the Server on a Computer

## Big picture

`host` is for apps and counts towards Connect's version. `api` is for the Hub,
which always has the same version, so it may change freely. The words are in [CONTEXT.md](../../CONTEXT.md), and the rules for
changing a contract in [AGENTS.md](../../AGENTS.md).

## Install

Private to this monorepo: add `"@kestack/connect-v2-server-contract": "workspace:*"`.

- `effect`: a contract is an Effect RPC group.

## Exports

### `@kestack/connect-v2-server-contract/api`

| Export      | What it does                                                               |
| ----------- | -------------------------------------------------------------------------- |
| `ServerApi` | The live `Status` of everything running here, and `Check` for changes now. |
| `Refused`   | The error of a call that was not carried out, with why, to show the User.  |

### `@kestack/connect-v2-server-contract/host`

| Export       | What it does                                                       |
| ------------ | ------------------------------------------------------------------ |
| `ServerHost` | An app's `Place`: its folder and where to listen. And `SetStatus`. |

## Usage

### Ask over any Transport

```ts
const client = yield * RpcClient.make(ServerApi);
```

- After a change, write its release, as in
  [`release/`](../../release/README.md), or CI fails.
