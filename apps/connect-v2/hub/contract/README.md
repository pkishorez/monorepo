# @kestack/connect-v2-hub-contract

What an app's ui may ask the Hub it shows in

## Big picture

It counts towards Connect's version. It never carries an app's own calls:
`Reach` gives the ui an address, and the two halves of the app talk directly. The words are in [CONTEXT.md](../../CONTEXT.md), and the rules for
changing a contract in [AGENTS.md](../../AGENTS.md).

## Install

Private to this monorepo: add `"@kestack/connect-v2-hub-contract": "workspace:*"`.

- `effect`: a contract is an Effect RPC group.

## Exports

### `@kestack/connect-v2-hub-contract/host`

| Export    | What it does                                                                        |
| --------- | ----------------------------------------------------------------------------------- |
| `HubHost` | The `Look`, the `Computers` this app runs on, and how to `Reach` its server on one. |
| `Refused` | The error of a call that was not carried out, with why, to show the User.           |

## Usage

### Ask over any Transport

```ts
const client = yield * RpcClient.make(HubHost);
```

- After a change, write its release, as in
  [`release/`](../../release/README.md), or CI fails.
