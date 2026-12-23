# @kestack/connect-contracts

Every contract between the parts of Connect, and the versions of each

## Big picture

A contract is one promise: what one part of Connect answers for one other
part. Its folder names both, so `src/connect-server/for-app-server/` is what the
Connect server promises every App server. A contract knows nothing of releases,
downloads or Users.

```
src/<who answers>/for-<who asks>/
├── contract.ts      the calls, written by hand
├── index.ts         what others import: the contract and its VERSION
└── versions.json    its history, newest first, generated and kept in Git
about/               the one call they all share, which never changes
compatibility/       says whether a caller and a provider still fit
generate/            works out each new version, and checks it
```

Each contract has its own version, a major and a minor, from `1.0`. Something
added is a minor, something broken is a major, and any other change to the code
moves neither. A break in one contract moves no other. Versions are counted
from production, which publishes every contract at `/contracts.json`. That file
is made from this folder when [Cloud](../cloud/server/README.md) is built, and is never
in Git.

Every contract holds `About`, which tells the version of the contract that is
answered now. A part compares it with the version it was built with: they fit
when the major is the same and the answered minor is the same or higher. `About`
never changes, so a very old part and a very new one can still find out that
they do not fit.

[monoverse.json](monoverse.json) lists who may import each contract, so a part
that reaches for one that is not its own fails lint. The words are in
[CONTEXT.md](../CONTEXT.md), and the rules for changing a contract in
[AGENTS.md](../AGENTS.md).

## Install

Private to this monorepo: add `"@kestack/connect-contracts": "workspace:*"`.

- `effect`: a contract is an Effect RPC group.
- `@kestack/auth-toolkit` says which calls need a signed-in User.

## Exports

### `@kestack/connect-contracts/cloud-server/for-launcher`

| Export                   | What it does                                                                                               |
| ------------------------ | ---------------------------------------------------------------------------------------------------------- |
| `CloudServerForLauncher` | What the Launcher may ask: `About`, and `CheckIn`, which answers `Run` with the Connect to run, or `Stop`. |
| `PATH`                   | Where it is answered.                                                                                      |
| `Refused`                | Why Cloud said no, in words for a person.                                                                  |
| `VERSION`                | The contract's version when this was built.                                                                |

### `@kestack/connect-contracts/cloud-server/for-connect-server`

| Export                        | What it does                                                                                                                                                                                                                                                                             |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CloudServerForConnectServer` | What the Connect server may ask Cloud: `About`, and `CheckIn`, with its version and how to reach it, which answers `Run` with this Computer's Apps, or `Stop`. Each App is `Running` or `Stopped`, with its `needs` and where to get its `app.json` and `server.mjs`, with their sha256. |
| `PATH`                        | Where it is answered.                                                                                                                                                                                                                                                                    |
| `Refused`                     | Why Cloud said no, such as a Computer that was stopped.                                                                                                                                                                                                                                  |
| `VERSION`                     | The contract's version when this was built.                                                                                                                                                                                                                                              |

### `@kestack/connect-contracts/cloud-server/for-cloud-ui`

| Export                  | What it does                                                                                                                                                                                                                                                                                        |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CloudServerForCloudUi` | What the Cloud UI may ask Cloud: `About`, `Computers`, how to reach each and which Apps it has, `Releases`, the versions the User is on and the latest, and one call for each button: `AddApp`, `RemoveApp`, `SetApp`, `Update`, `UpdateApp`, `StartComputer`, `StopComputer` and `RemoveComputer`. |
| `PATH`                  | Where it is answered.                                                                                                                                                                                                                                                                               |
| `Refused`               | Why Cloud said no, such as a Computer that is not stopped yet and cannot be removed.                                                                                                                                                                                                                |
| `VERSION`               | The contract's version when this was built.                                                                                                                                                                                                                                                         |

### `@kestack/connect-contracts/launcher/for-connect-server`

| Export                     | What it does                                                                                                 |
| -------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `LauncherForConnectServer` | What the Connect server may ask: `About`, `GetSetup` with the key it was started with, and `CheckWithCloud`. |
| `PATH`                     | Where it is answered.                                                                                        |
| `Refused`                  | Why the Launcher said no: a key it did not give.                                                             |
| `VERSION`                  | The contract's version when this was built.                                                                  |

### `@kestack/connect-contracts/connect-server/for-cloud-ui`

| Export                    | What it does                                                                                                                                                                                                                            |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ConnectServerForCloudUi` | What the Cloud UI may ask the Connect server, over a WebSocket opened with its key: `About`, `Apps`, which streams each App on the Computer with its status and key, `CheckWithCloud`, and `DeleteData`, for an App's data left behind. |
| `PATH`                    | Where it is answered.                                                                                                                                                                                                                   |
| `Refused`                 | Why the Connect server said no, such as data that belongs to an App still on the Computer.                                                                                                                                              |
| `VERSION`                 | The contract's version when this was built.                                                                                                                                                                                             |

### `@kestack/connect-contracts/connect-server/for-app-server`

| Export                      | What it does                                                                                                                              |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `ConnectServerForAppServer` | What an App's server may ask, with its pass: `About`, `Setup`, which streams its port, key and data folder, and `Report`, why it crashed. |
| `PATH`                      | Where it is answered.                                                                                                                     |
| `Refused`                   | Why the Connect server said no, such as a pass it does not know.                                                                          |
| `VERSION`                   | The contract's version when this was built.                                                                                               |

### `@kestack/connect-contracts/cloud-ui/for-app-ui`

What an App's UI may ask the Cloud UI over a MessagePort. `CloudUiForAppUi` holds these calls:

- `Computers`: each of the User's Computers that runs the App, with no `server` while it cannot be reached.
- `KeptFiles`, `KeepFile`, `ForgetFile`, `OpenKeptFile`: files of the App's server kept on this device. A file is named by its Computer and its path, never by an address, because addresses change.
- `Replica.*`: the App's own storage on this device, from `@kestack/replica-toolkit/rpc`.
- `FullScreen`: Connect's tabs hide until this stream is closed, or the App is gone. It ends by itself when the person presses Back on their phone or browser.
- `SafeArea`: how much of each edge of the App's frame the phone covers, in CSS pixels.
- `About` and `PlayHaptic`.

| Export            | What it does                                               |
| ----------------- | ---------------------------------------------------------- |
| `CloudUiForAppUi` | The contract above.                                        |
| `HANDSHAKE`       | The tag of the message that hands an App's frame its port. |
| `Refused`         | Why the Cloud UI said no, such as a haptic it cannot play. |
| `VERSION`         | The contract's version when this was built.                |

### `@kestack/connect-contracts/compatibility`

| Export                 | What it does                                                                                                           |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `checkCompatibility`   | Compares the version a caller was built with and the provider's: `compatible`, `caller-too-old` or `provider-too-old`. |
| `checkAbout`           | Adds that answer to what a provider's `About` told.                                                                    |
| `compatibilityMessage` | Says it in words, and who must be updated.                                                                             |
| `CheckedAbout`         | The Schema and type of what `checkAbout` gives.                                                                        |
| `PROVIDED_TO_APPS`     | The versions of the two contracts for Apps this Connect answers, as each Connect release says in `provides`.           |
| `checkNeeds`           | Compares what an App needs, contract by contract, with what a Connect provides. A contract not provided is too old.    |
| `needsMessage`         | Says one of those in words, and who must be updated.                                                                   |

### `@kestack/connect-contracts/contracts.json`

Every contract as it is now: its address, its versions, and its calls. Only Cloud reads it, to publish
it. `pnpm -F @kestack/connect-contracts build:json` makes it, and dates each version
that has no date with the time of the build. A deploy to production runs `generate` just before
it, so a version that is already live keeps its date.

## Usage

### Ask another part what it is, and whether it still fits

```ts
export const aboutCloud = (url: string) =>
  Effect.scoped(
    Effect.flatMap(RpcClient.make(CloudServerForLauncher), (answerer) =>
      Effect.map(answerer.About(), checkAbout(VERSION)),
    ),
  ).pipe(
    Effect.provide(client(CloudServerForLauncher, { url: `${url}${PATH}` })),
  );
```

- `client` is from
  [`@kestack/rpc-toolkit/rpc/http`](../../../foundation/toolkits/rpc-toolkit/README.md).
- `compatibilityMessage('Launcher', cloud)` then says "Launcher must be updated:
  Launcher was built with Cloud 1.4, and Cloud is 2.0".

### Change a contract

Change its `contract.ts`, then:

```sh
pnpm -F @kestack/connect-contracts generate
```

1. It downloads `/contracts.json` from production, `https://connect.kishore.app`.
   `CONNECT_PRODUCTION_URL` names another address, such as a stand-in's.
2. It reads every contract in `src/`.
3. It compares the two, contract by contract.
4. It writes each `versions.json`: production's history, and one new entry on
   top if the calls, or the address they are answered at, changed. A break is a major, anything else a minor.

The new entry says what changed:

```json
{
  "version": "1.1",
  "date": null,
  "changes": ["SafeJoin: a new call"],
  "breaks": []
}
```

- `breaks` lists what stops an older caller, and `changes` what does not. Each
  says where first: `Join.payload.code: a new required field`.
- Never edit the file: whatever is edited is put back.
- `date` is when the version was deployed to production, in UTC. It is `null` until
  then, and is copied from production after that.
- Run it as often as you like: there is only ever one new entry, and it goes
  away when the change is undone.
- In a merge conflict, keep production's side and generate again.
- If production does not answer it stops, unless every contract is still at its
  first version.

### Add a contract

- Add its folder with a `contract.ts` that exports one `RpcGroup` holding
  `AboutCall`, and its `PATH` or `HANDSHAKE`, and an `index.ts` like the others, its export in
  `package.json` and its guest list in `monoverse.json`. Then generate.

### Check the versions

```sh
pnpm -F @kestack/connect-contracts generate:check
```

It writes nothing. CI runs it on `main` and on every pull request, but for one
that changes only changesets and changelogs. It fails when:

- a `versions.json` differs from what `generate` would write, in anything but
  `date`;
- a contract that is live is gone, or any `About` changed.

A break does not fail it: it only has to be written down as one.
