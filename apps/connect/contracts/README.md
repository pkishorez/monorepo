# @kestack/connect-contracts

Every contract between the parts of Connect, and the revisions of each

## Big picture

A contract is one promise: what one part of Connect answers for one other
part. Its folder names both, so `src/connect-server/for-app-server/` is what the
Connect server promises every App server. Whatever was built with a contract
keeps working: a call is only ever added, or deprecated and still answered.

```
src/<who answers>/for-<who asks>/
├── contract.ts      the calls to use
├── deprecated.ts    old calls, answered for ever
├── index.ts         what others import
└── revisions.json   its history, newest first, generated
about/               the one call they all share, which never changes
connect/             the Connect number an App is built for
compatibility/       says whether a provider must be updated first
mcp/                 how one part offers tools for an AI, and another passes them on
cards/               what an App's tool answers for the cards of a chat, and the line to a card's page
generate/            works out each new revision, and refuses a break
contracts.json       the exact shape of every call, generated
connect.json         each Connect number and the two revisions Apps get with it, generated
```

Each contract has its own revision: 1, 2, 3. A call added, safely changed or
deprecated makes the next one. A caller compares the revision it was built with
to the one the provider's `About` tells: only a provider that is behind must be
updated, never a caller.

`connect-server/for-connect-ui` is the one contract with no revisions and no
`About`: its two halves are always in the same release, so it may change freely.

[monoverse.json](monoverse.json) lists who may import each contract, so a part
that reaches for one that is not its own fails lint. The words are in
[CONTEXT.md](../CONTEXT.md), and the rules for changing a contract in
[AGENTS.md](../AGENTS.md).

## Install

Private to this monorepo: add `"@kestack/connect-contracts": "workspace:*"`.

- `effect`: a contract is an Effect RPC group.
- `@kestack/auth-toolkit` says which calls need a signed-in User.

## How a call is named

Every call but `About` is named `Thing.Verb`, never deeper, and the verb says how
it answers:

- `Watch` streams what is true now, then again after every change.
- `Hold…` streams nothing. It lasts while the stream is open, and the part that
  answers ends it when it is over.
- `Get` reads what is true now, once.
- Any other verb does something, and answers once.

The code that asks reads the same: `Apps.Get` is `cloud.apps.get`, and
`Apps.Watch` is `connectServer.apps.watch`. A contract with three Things or more
has one file for each, such as `apps.ts`, and the handlers that answer it have one
file of the same name.

An answer that carries something is always an object, so it can gain a field.
`appId` is always an App's id, and `serverSha256` which `server.mjs` or Connect
server file something is, by its SHA-256.

## Exports

Every contract with revisions exports these five beside its own group:

| Export                | What it does                                                                             |
| --------------------- | ---------------------------------------------------------------------------------------- |
| `PATH` or `HANDSHAKE` | Where it is answered, or the name of the message or the export that hands over its port. |
| `Refused`             | Why the part said no, in words for a person.                                             |
| `REVISION`            | The contract's newest revision when this was built.                                      |
| `PROVIDED`            | The revisions answered, for `About`: the newest one, and always 1 as the oldest.         |
| `…Answers`            | The same calls and the deprecated ones, for the part that answers.                       |

### `@kestack/connect-contracts/cloud-server/for-launcher`

| Export                   | What it does                                                                                                                                              |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CloudServerForLauncher` | What the Launcher may ask: `Computer.CheckIn`, answered `Run` with the Connect server to run and the Launcher revision it needs, or `Stop`, or `SignOut`. |

### `@kestack/connect-contracts/cloud-server/for-connect-server`

| Export                        | What it does                                                                                                                                                                                                                     |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CloudServerForConnectServer` | What the Connect server may ask Cloud: `Computer.CheckIn`, with how to reach it, answered `Run` with this Computer's Apps, each `Running` or `Stopped` and its file, or `Update` when another Connect is to run here, or `Stop`. |
| `AppId`                       | The Schema of an App's id: lowercase letters, digits and dashes.                                                                                                                                                                 |
| `WantedApp`                   | The Schema of one App a Computer should have.                                                                                                                                                                                    |

### `@kestack/connect-contracts/cloud-server/for-cloud-ui`

| Export                  | What it does                                                                                                                                                                                             |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CloudServerForCloudUi` | What the Cloud UI may ask Cloud: `Release.Get`, the Connect this User is on, or none before a first Computer signs in, and whether there is a newer one; and `Release.Update`, for Connect and its Apps. |

### `@kestack/connect-contracts/cloud-server/for-connect-ui`

| Export                    | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CloudServerForConnectUi` | What the Connect UI may ask Cloud: `Computers.Get`, `Apps.Get`, `Release.Get`, whether Connect has an update, what it restarts and when it was released, and one call for each button: `Release.Update` for Connect and its Apps, `Apps.Update` for one App alone, `Apps.Add`, `Apps.Start`, `Apps.Stop`, `Apps.Remove`, `LocalApps.Add`, for an App in a folder on one Computer, `Computers.Start`, `Computers.Stop` and `Computers.Remove`; and `Favourites.Get`, `Favourites.Save`, `Favourites.Move` and `Favourites.Remove`, for the models the User keeps. |
| `CallsForConnectUi`       | The one address of Cloud that a call of the Connect UI passes through, sent as text by the page that signs it.                                                                                                                                                                                                                                                                                                                                                                                                                                                   |

### `@kestack/connect-contracts/cloud-ui/for-connect-ui`

What the Connect UI may ask the page it opens in, over a MessagePort.

- `Screen.Ready` says the Connect UI may be shown. The page keeps it covered until
  then.
- `Release.Get` names the Connect server file it goes with, by its SHA-256.
- `Cloud.Ask` sends one of its calls to Cloud, signed by the Cloud UI.
- `Accounts.Watch` streams who is signed in. `Accounts.Add`,
  `Accounts.SwitchTo`, `Accounts.SignOut` and `Accounts.SignOutAll` change it.
- `Release.Check` has the page read the User's release again. If Connect changed,
  the page downloads the new Connect UI, then reloads, and never answers.

| Export                | What it does                                                                                                                                |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `CloudUiForConnectUi` | The contract above.                                                                                                                         |
| `DEVICE`              | Where both UIs keep things on the device: the storage's name, the folder each account has in it, and the list there of the files Apps keep. |
| `HANDSHAKE`           | The name the Connect UI's file exports: a function given a place, the port, and whom to tell when it breaks.                                |

### `@kestack/connect-contracts/launcher/for-connect-server`

| Export                     | What it does                                                                                      |
| -------------------------- | ------------------------------------------------------------------------------------------------- |
| `LauncherForConnectServer` | What the Connect server may ask: `Setup.Get` with the key it was started with, and `Cloud.Check`. |

### `@kestack/connect-contracts/connect-server/for-connect-ui`

| Export                      | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ConnectServerForConnectUi` | What the Connect UI may ask, over a WebSocket opened with the Computer's key: `Apps.Watch`, which streams each App with its status and key, and how a Local App's build goes; `LocalApps.Reload` and `LocalApps.Stop`, which build one again and stop that; `LocalApps.Get` and `LocalApps.Create`, the code in `sources/` and making a new App there; `Folders.Get`, the folders in one, and which hold an App; `Agents.*`, the accounts on the Computer: how each is, its models, what is left of its usage, signing in to it or giving it a key, what there is to sign in to, and installing or updating Claude Code; `Cloud.Check`; and `AppData.Delete`. It has no `About` and no revisions. |
| `UploadsCalls`              | The files a User adds to a message, over a WebSocket of their own at `UPLOADS_PATH`, with the same key and in binary. `Uploads.Open` starts one, or goes on with it, and says how many bytes have arrived: all of them when a chat has the file already. `Uploads.Part` adds at most `PART_BYTES` at `at`; several may be on their way at once. One that came too early fails with `NotNext`, which says what has arrived. `Uploads.Remove` deletes one that was not sent. A file is `LARGEST_FILE` at most.                                                                                                                                                                                      |
| `ChatFile`                  | A file of a message. Its `fileId`, small letters, digits, `-` and `_`, is made by the device and is the same in `Uploads.Open` and in `Chats.Send`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `ChatLink`                  | What `Chats.Links` gives for each thing asked about, in the same order, or `null` when it can't be shown: an address that ends at `until`, and the name, type and size. Asked about is a path as an agent wrote it, the `path` of a picture in a message, or a `fileId` of that chat. Read it as `new URL(address, <the Computer's address>)`. After a restart of Connect an address no longer works: ask again.                                                                                                                                                                                                                                                                                  |
| `FILES_PREFIX`              | Where those addresses are.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |

### `@kestack/connect-contracts/connect-server/for-app-server`

| Export                      | What it does                                                                                                                                 |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `ConnectServerForAppServer` | What an App's server may ask, with its pass: `Setup.Watch`, which streams its port, key and data folder, and `Crash.Report`, why it crashed. |
| `TOOLS_PATH`                | Where every App server answers its tools, over MCP, with the key of its `Setup`.                                                             |

### `@kestack/connect-contracts/connect-ui/for-app-ui`

What an App's UI may ask the Connect UI over a MessagePort.

Any call but `About` may fail with `Refused`, saying why.

| Call                   | What it does                                                                                                                                                                                                                                                                                               |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Computers.Watch`      | `{ computers }`: each of the User's Computers that runs the App, its `server` `null` while it cannot be reached.                                                                                                                                                                                           |
| `Screen.Watch`         | `{ safeArea }`: how much of each edge of the App's frame the phone covers, in CSS pixels.                                                                                                                                                                                                                  |
| `Screen.HoldUntilBack` | Held while something is open over the App: a phone's tabs hide. It ends when the person presses Back or leaves the App's tab, and the App closes it to let go sooner. Of several, Back ends the newest.                                                                                                    |
| `Files.Watch`          | `{ files }`: each file kept on this device, or on its way, and how far it is.                                                                                                                                                                                                                              |
| `Files.Keep`           | Asks for a file to be kept, and answers at once. Connect downloads it, whether or not the App stays open. Asked again, it tries again.                                                                                                                                                                     |
| `Files.Forget`         | Takes a file off this device.                                                                                                                                                                                                                                                                              |
| `Files.Open`           | `{ file }`: the bytes of a kept file.                                                                                                                                                                                                                                                                      |
| `Haptics.Play`         | Plays a haptic, by name or as a list of taps, unless the person turned haptics off.                                                                                                                                                                                                                        |
| `Release.Watch`        | `{ update, releasedAt, check, local }`: the update that waits, or `null`, with what restarts; when it was released, the update or else this App; and whether Connect is checking, or why it could not. `local` is there only for a Local App: its folder, the build that runs, and how the last ones went. |
| `Release.Check`        | Asks Cloud again whether this App has an update. `Release.Watch` says what came of it.                                                                                                                                                                                                                     |
| `Release.Update`       | Moves this App alone to its newest, on every Computer. Builds a Local App again.                                                                                                                                                                                                                           |
| `Release.StopBuild`    | Stops a Local App's build.                                                                                                                                                                                                                                                                                 |
| `Things.Watch`         | `{ thing }`: what the address names, by its collection, id and Computer, or `null`. A card, a link, Back, Forward and `Things.Show` change it. It is `null` again once the User goes elsewhere, or after `Things.Leave`.                                                                                   |
| `Things.Show`          | The App opened a thing itself: the address names it from now on, and Back leaves it.                                                                                                                                                                                                                       |
| `Things.Leave`         | The User closed or deleted the thing: `Things.Watch` says `null`, and the App stays open.                                                                                                                                                                                                                  |
| `Replica.*`            | The App's own storage on this device, from `@kestack/replica-toolkit/rpc`.                                                                                                                                                                                                                                 |

A file is named by its Computer and its path, never by an address, because
addresses change. The App follows Connect's theme with no call: Connect puts
web-platform's theme script in the frame, which hears it from the page.

| Export              | What it does                                               |
| ------------------- | ---------------------------------------------------------- |
| `ConnectUiForAppUi` | The contract above.                                        |
| `HANDSHAKE`         | The tag of the message that hands an App's frame its port. |
| `KeptFile`          | The Schema of one kept file, and how far it is.            |

### `@kestack/connect-contracts/connect`

| Export    | What it does                                            |
| --------- | ------------------------------------------------------- |
| `CONNECT` | The newest Connect number, which an App's build writes. |

### `@kestack/connect-contracts/compatibility`

| Export                 | What it does                                                                                          |
| ---------------------- | ----------------------------------------------------------------------------------------------------- |
| `checkCompatibility`   | Compares the revision a caller was built with and the provider's: `compatible` or `provider-too-old`. |
| `checkAbout`           | Adds that answer to what a provider's `About` told.                                                   |
| `compatibilityMessage` | Says it in words.                                                                                     |
| `CheckedAbout`         | The Schema of what `checkAbout` gives.                                                                |

### `@kestack/connect-contracts/mcp`

How an App server offers tools for an AI, the Connect server passes on those of
every App, and Cloud those of every Computer.

| Export                                               | What it does                                                                                                                                       |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `MCP_PATH`                                           | Where the Connect server and Cloud answer them: `/mcp`.                                                                                            |
| `mcpRoute`                                           | Answers tools at a path to whoever offers the `key` as a Bearer token, and any other request with a 401. It keeps no sessions and logs no request. |
| `askTools`                                           | Lists the tools such a route has now.                                                                                                              |
| `askTool`                                            | Calls one of them. A tool that says it failed is an answer, not a failure.                                                                         |
| `offerTools`                                         | Offers the tools there are at the moment it is asked, and tells clients that listen of each change.                                                |
| `sayWhenToolsChange`                                 | Only the telling, for a part that answers the tools itself.                                                                                        |
| `hasKey`                                             | Whether a request offers the key.                                                                                                                  |
| `askingWhich`, `whichAsked`, `sayWhich`, `nameApart` | The field `onComputer` of a tool that several Computers have: put on, taken off, asked for, and the name of each Computer.                         |
| `failed`                                             | The answer of a tool that did nothing, with why.                                                                                                   |

## Usage

### Ask another part what it is, and whether it still fits

```ts
export const aboutCloud = (url: string) =>
  Effect.scoped(
    Effect.flatMap(RpcClient.make(CloudServerForLauncher), (answerer) =>
      Effect.map(answerer.About(), checkAbout(REVISION)),
    ),
  ).pipe(
    Effect.provide(client(CloudServerForLauncher, { url: `${url}${PATH}` })),
  );
```

- `client` is from
  [`@kestack/rpc-toolkit/rpc/http`](../../../foundation/toolkits/rpc-toolkit/README.md).
- `compatibilityMessage('Launcher', cloud)` then says "Cloud must be updated: it
  is at revision 2, and Launcher needs 3".

### Change a contract

Edit it, then:

```sh
pnpm -F @kestack/connect-contracts generate
```

It fetches the `connect-prod` Git tag, which is what production answers,
compares it with the contracts here, and writes the generated files:

```json
{
  "revision": 4,
  "calls": ["ReportCrash", "Setup"],
  "deprecated": ["Report"],
  "changes": { "added": ["ReportCrash"], "deprecated": ["Report"] }
}
```

- `calls` and `deprecated` are everything answered at that revision. `About` is
  always there, so it is left out.
- There is one new revision since production, however many changes it holds. It
  goes away when they are undone, and never changes once it shipped.
- `connect.json` gets a new number when either contract for Apps has a new
  revision: `connect-server/for-app-server` or `connect-ui/for-app-ui`.
- Never edit a generated file: whatever is edited is put back. In a merge
  conflict, run `generate` again.

| You                                                  | It                                     |
| ---------------------------------------------------- | -------------------------------------- |
| add a call, or an optional field                     | makes the next revision                |
| move a call to `deprecated.ts` as it is              | makes the next revision                |
| break or delete a call                               | refuses: deprecate it, and add another |
| change or delete a deprecated call, or bring it back | refuses: it is answered for ever       |
| add a call without the error `Refused`               | refuses: every call may have to say no |
| change the address or `About`, or delete a contract  | refuses                                |

Before the first production deploy there is no `connect-prod`, so every contract
stays at revision 1 and may change freely. A call that keeps its shape and does
something else is a break no check sees.

`pnpm -F @kestack/connect-contracts generate:check` writes nothing, and fails
when a rule above is broken or a generated file is out of date. CI runs it.

### Add a contract

Add its folder with:

- a `contract.ts` that exports one `RpcGroup` holding `AboutCall`, and its
  `PATH` or `HANDSHAKE`;
- a `deprecated.ts` that exports an empty `Deprecated`, and a `revisions.json`
  holding `[]`;
- an `index.ts` like the others, its export in `package.json` and its guest list
  in `monoverse.json`. Then generate.
