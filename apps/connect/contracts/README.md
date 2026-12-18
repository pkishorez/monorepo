# @kestack/connect-contracts

Every contract between the parts of Connect, each open only to the part that answers it and the part that asks

## Big picture

Each file is one connection, named for both ends: `cloud/for-launcher` is what
the Launcher may ask Cloud. Every contract holds `About` for now, which tells
the name, the version and the description of the part that answers.

[monoverse.json](monoverse.json) lists who may import each one, so a part that
reaches for a contract that is not its own fails lint. The words are in
[CONTEXT.md](../CONTEXT.md), and the rules for changing a contract in
[AGENTS.md](../AGENTS.md).

## Install

Private to this monorepo: add `"@kestack/connect-contracts": "workspace:*"`.

- `effect`: a contract is an Effect RPC group.

## Exports

### `@kestack/connect-contracts/cloud/for-launcher`

| Export             | What it does                              |
| ------------------ | ----------------------------------------- |
| `CloudForLauncher` | What the Launcher may ask Cloud: `About`. |
| `PATH`             | Where it is answered.                     |

### `@kestack/connect-contracts/cloud/for-connect-server`

| Export                  | What it does                                    |
| ----------------------- | ----------------------------------------------- |
| `CloudForConnectServer` | What the Connect server may ask Cloud: `About`. |
| `PATH`                  | Where it is answered.                           |

### `@kestack/connect-contracts/cloud/for-connect-ui`

| Export              | What it does                                |
| ------------------- | ------------------------------------------- |
| `CloudForConnectUi` | What the Connect UI may ask Cloud: `About`. |
| `PATH`              | Where it is answered.                       |

### `@kestack/connect-contracts/launcher/for-connect-server`

| Export                     | What it does                                           |
| -------------------------- | ------------------------------------------------------ |
| `LauncherForConnectServer` | What the Connect server may ask the Launcher: `About`. |
| `PATH`                     | Where it is answered.                                  |

### `@kestack/connect-contracts/connect-server/for-connect-ui`

| Export                      | What it does                                             |
| --------------------------- | -------------------------------------------------------- |
| `ConnectServerForConnectUi` | What the Connect UI may ask the Connect server: `About`. |
| `PATH`                      | Where it is answered.                                    |

### `@kestack/connect-contracts/connect-server/for-app-server`

| Export                      | What it does                                              |
| --------------------------- | --------------------------------------------------------- |
| `ConnectServerForAppServer` | What an app's server may ask the Connect server: `About`. |
| `PATH`                      | Where it is answered.                                     |

### `@kestack/connect-contracts/connect-ui/for-app-ui`

| Export              | What it does                                                 |
| ------------------- | ------------------------------------------------------------ |
| `ConnectUiForAppUi` | What an app's UI may ask the Connect UI: `About`.            |
| `HELLO`             | The message an app's frame sends with the port to answer on. |

## Usage

### Ask another part what it is

```ts
export const aboutCloud = (url: string) =>
  Effect.scoped(
    Effect.flatMap(RpcClient.make(CloudForLauncher), (answerer) =>
      answerer.About(),
    ),
  ).pipe(Effect.provide(client(CloudForLauncher, { url: `${url}${PATH}` })));
```

- `client` is from
  [`@kestack/rpc-toolkit/rpc/http`](../../../foundation/toolkits/rpc-toolkit/README.md).
- After a change, write its release, as in
  [`release/`](../release/README.md), or CI fails.
