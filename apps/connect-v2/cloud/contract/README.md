# @kestack/connect-v2-cloud-contract

What the Launcher, the Server and the Hub may ask Cloud

## Big picture

Cloud introduces a Computer and the Hub, and keeps what the User chose. Each
door is for one part that asks, and `launcher` must never break. The words are in [CONTEXT.md](../../CONTEXT.md), and the rules for
changing a contract in [AGENTS.md](../../AGENTS.md).

## Install

Private to this monorepo: add `"@kestack/connect-v2-cloud-contract": "workspace:*"`.

- `effect`: a contract is an Effect RPC group.

## Exports

### `@kestack/connect-v2-cloud-contract/hub`

| Export        | What it does                                                                    |
| ------------- | ------------------------------------------------------------------------------- |
| `CloudForHub` | `Overview`, a `Pass` to one Computer, and changing Connect, apps and Computers. |
| `Refused`     | The error of a call that was not carried out, with why, to show the User.       |

### `@kestack/connect-v2-cloud-contract/launcher`

| Export             | What it does                                                                  |
| ------------------ | ----------------------------------------------------------------------------- |
| `CloudForLauncher` | `Latest`: the Server to run, where to download it, and the Launcher it needs. |
| `Refused`          | The error of a call that was not carried out, with why, to show the User.     |

### `@kestack/connect-v2-cloud-contract/server`

| Export           | What it does                                                               |
| ---------------- | -------------------------------------------------------------------------- |
| `CloudForServer` | `Join` as a Computer, get a `Tunnel`, `SetAddress`, and the `Apps` to run. |
| `Refused`        | The error of a call that was not carried out, with why, to show the User.  |

## Usage

### Ask over any Transport

```ts
const client = yield * RpcClient.make(CloudForHub);
```

- After a change, write its release, as in
  [`release/`](../../release/README.md), or CI fails.
