# @kestack/connect-contracts

Every contract between the parts of Connect, and the versions of each

## Big picture

```
src/<who answers>/for-<who asks>/
├── contract.ts      the calls, written by hand
└── versions.json    its history, newest first, generated
generate/            works out each new version, and checks it
```

Each folder in `src/` is one connection: `cloud/for-launcher` is what the
Launcher may ask Cloud. Every contract holds `About` for now, which tells the
name, the version and the description of the part that answers.

Production publishes every contract and its versions at `/contracts.json`, and
the next version is always counted from there. That file is made from this
folder when [Cloud](../cloud/README.md) is built, and is never in Git.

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

### `@kestack/connect-contracts/contracts.json`

Every contract as it is now, with its versions. Only Cloud reads it, to publish
it. `pnpm -F @kestack/connect-contracts bundle` makes it, and dates each version
that has no date with the time of the build. A deploy to production runs `generate` just before
it, so a version that is already live keeps its date.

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

### Change a contract

Change its `contract.ts`, then:

```sh
CONNECT_PRODUCTION_URL=https://connect.kishore.app pnpm -F @kestack/connect-contracts generate
```

1. It downloads `/contracts.json` from production.
2. It reads every contract in `src/`.
3. It compares the two, contract by contract.
4. It writes each `versions.json`: production's history, and one new entry on
   top if the calls changed. A break is a major, anything else a minor.

Then say why in the new entry, in place of `Missing notes`:

```json
{
  "version": "1.1",
  "date": null,
  "why": "A safer way to join",
  "changes": ["SafeJoin: a new call"],
  "breaks": []
}
```

- `breaks` lists what stops an older caller, and `changes` what does not. Each
  says where first: `Join.payload.code: a new required field`.
- `why` is the only thing to edit, on any entry and at any time. It is never
  overwritten. Anything else edited is put back.
- `date` is when the version was deployed to production, in UTC. It is `null` until
  then, and is copied from production after that.
- Run it as often as you like: there is only ever one new entry, and it goes
  away when the change is undone.
- In a merge conflict, keep production's side and generate again.
- If production does not answer it stops, unless every contract is still at its
  first version.

### Add a contract

- Add its folder with a `contract.ts` that exports one `RpcGroup`, its export in
  `package.json` and its guest list in `monoverse.json`. Then generate.

### Check the versions

```sh
CONNECT_PRODUCTION_URL=https://connect.kishore.app pnpm -F @kestack/connect-contracts check
```

- It writes nothing, and fails when a `versions.json` differs in anything but
  `why` and `date`. CI runs it on every pull request and on `main`.
