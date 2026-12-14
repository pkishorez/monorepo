# @kestack/connect-host-contract

What the Hub and a framed Plugin UI say to each other over one MessagePort: the Host RPC groups, the handshake that hands the port over, and the phone's Local page helpers

## Big picture

A Plugin UI runs only inside a Hub frame, and its only line to the world is
this contract over the `MessagePort` the page hands the Hub with
`FrameConnect`
([ADR 0067](../../docs/adr/0067-plugins-run-only-in-hub-frames-and-connect-splits-into-packages.md)).
It never knows a URL, a cookie or a zone: it asks the Hub, and the Hub
forwards to Cloud.

`HostRpc` is six small groups, one job each, put together. `ComputersRpc`
streams the account, the Computers running this Plugin and the storage mode.
`CallsRpc` calls a Computer's Plugin server with an already encoded payload,
so the Hub needs no Plugin's schemas. `FilesRpc` reads a Plugin's Files.
`PhoneRpc` is the Phone line. `ChatRpc` is the Chat in every App.
`LifecycleRpc` is the page drawn, immersive, its theme and insets, its updates
and Tidy. A Hub may serve, and a test drive, one group at a time.

It builds only on [`@kestack/connect-plugin-contract`](../plugin/README.md),
never on the Cloud contract. The words are in [CONTEXT.md](../../CONTEXT.md).

## Install

Private to this monorepo: add `"@kestack/connect-host-contract": "workspace:*"`.

- `effect`: every group is an Effect RPC group.

## Exports

### `@kestack/connect-host-contract`

| Export                                                                                    | What it does                                                                                                                                                                                                          |
| ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `HostRpc`                                                                                 | Every group below put together: what the Hub serves a frame.                                                                                                                                                          |
| `HostRefused`                                                                             | The error when the Hub will not do what was asked, with `why`.                                                                                                                                                        |
| `ComputersRpc`                                                                            | `Computers`: streams `ComputersState`.                                                                                                                                                                                |
| `ComputersState`, `Computer`, `Storage`                                                   | The account, its Computers with Status and Version, and `ephemeral` or `persistent`.                                                                                                                                  |
| `CallsRpc`                                                                                | `Call` and `Stream`: one action on one Computer, its input and answer already encoded; `Restart`, the Plugin's server there started again.                                                                            |
| `CallAsked`, `Encoded`, `CallFailed`                                                      | A call, an encoded value, and the action's own error, encoded.                                                                                                                                                        |
| `FilesRpc`                                                                                | `ReadFile` streams a file's `Head`, then its `Bytes`; `FileLink` gives a link to it.                                                                                                                                  |
| `FileAsked`, `FileRange`, `FilePart`, `FileNotFound`, `FILE_PIECE_MAX`                    | A file asked for, a range of it, one part back, and the error for none.                                                                                                                                               |
| `PhoneRpc`                                                                                | `Phone`, `Feel`, `Notify`, `Download`, `ReadDownload`, `RemoveDownload`, `TakeLink`; `OpenLink`, an http(s) link opened outside the page; `SaveFile`, a small file the page made, saved or shared by the device.      |
| `PhoneState`, `PhoneOffers`, `PhoneDownload`, `SharedLink`, `DownloadPiece`, `Touch`      | What the phone offers and holds for the page, and a tap's feel.                                                                                                                                                       |
| `noPhone`, `noPhoneState`                                                                 | What a page is given where there is no phone.                                                                                                                                                                         |
| `OutsideLink`, `isOutsideLink`                                                            | An `http` or `https` address with no name or password in it: the only links `OpenLink` takes.                                                                                                                         |
| `FileToSave`, `FileName`, `MimeType`, `SAVE_FILE_MAX`                                     | A file to save: its name with no folder, its type and its bytes, at most 8 MiB.                                                                                                                                       |
| `ChatRpc`                                                                                 | `ChatChoices`, `Chats`, `ChatStart`, `ChatSend`, `ChatOpen`, `ChatRespond`, `ChatCancel`, `ChatNotes`.                                                                                                                |
| `StartChat`, `SendChat`, `ChatAt`, `AnswerApproval`                                       | What starts and continues a Chat, names one, and answers an Approval.                                                                                                                                                 |
| `noChat`                                                                                  | `ChatRpc` handlers that refuse every call, with why.                                                                                                                                                                  |
| `LifecycleRpc`                                                                            | `Page`, `Drawn`, `SetImmersive`, `OpenSettings`, `CheckForUpdate`, `UpdateNow`, `Tidy`, `Tidied`.                                                                                                                     |
| `PageState`, `Insets`, `Theme`, `ThemeName`, `PageVersion`, `InstalledPage`, `PageUpdate` | The room to keep clear, the theme, light or dark, and the Hub's own by name, the Version shown and the one installed, and whether the page runs the Version its Computers serve: offline, current, updating or stuck. |
| `SettingsPlace`, `zeroInsets`                                                             | Where Settings opens, and no room to keep clear.                                                                                                                                                                      |
| `TidyPlan`, `TidyAsked`, `Tidied`                                                         | What to keep, `Accounts` or `Computers`, as asked, and the page's answer.                                                                                                                                             |
| `FrameBoot`, `FrameConnect`, `FrameFailed`, `FRAME_CONNECT`, `FRAME_FAILED`               | What a page posts first: its port, or why it failed.                                                                                                                                                                  |
| `isLocalPage`, `LOCAL_PAGE_SCHEME`, `LOCAL_PAGE_HOST_SUFFIX`                              | Whether an address is a Local page the phone serves.                                                                                                                                                                  |

## Usage

### The handshake: one message from the page

The page makes a `MessageChannel`, keeps `port1`, and posts
`{ _tag: 'FrameConnect' }` to its parent with target `'*'`, transferring
`port2`. The Hub serves `HostRpc` on the port it was handed, only when the
message came from the window of a frame it drew, and posts nothing back.
There is no other form. A page that cannot start posts
`{ _tag: 'FrameFailed', why }` instead.

```ts
const { port1, port2 } = new MessageChannel();
parent.postMessage({ _tag: FRAME_CONNECT }, '*', [port2]);
// the page's Host client runs on port1
```

### Serve one group over a port, and call it from the page

```ts
import { Effect, Layer, Stream } from 'effect';
import { RpcClient } from 'effect/rpc';
import { client, server } from '@kestack/rpc-toolkit/rpc/message-port';
import { CallsRpc, HostRefused } from '@kestack/connect-host-contract';

const { port1, port2 } = new MessageChannel();

const hub = server(CallsRpc, port2).pipe(
  Layer.provide(
    CallsRpc.toLayer({
      Call: ({ computer }) =>
        Effect.fail(new HostRefused({ why: `${computer} is offline` })),
      Stream: () => Stream.empty,
    }),
  ),
);

const page = Effect.gen(function* () {
  const context = yield* Layer.build(client(CallsRpc, port1));
  const rpc = yield* RpcClient.make(CallsRpc).pipe(
    Effect.provideContext(context),
  );
  return yield* rpc.Call({ computer: 'c1', action: 'list' });
});
```

- The Hub builds `HostRpc` from one Layer per group; `src/tests/` drives each
  group alone across a real `MessageChannel`.
- Cancelling a `Stream` on the page stops it on the Hub.

### Open a link, or save a file, outside the page

A framed page has no popups and no downloads, so it asks the Hub. The Hub
acts only on the page's own request, which carries the person's tap.

```ts
yield * rpc.OpenLink({ url: 'https://example.com/post' });
yield *
  rpc.SaveFile({
    name: 'Lesson one.txt',
    type: 'text/plain;charset=utf-8',
    bytes: new TextEncoder().encode(transcript),
  });
```

- `OpenLink` takes only `http` and `https`; the Hub opens a new tab on the
  web and the system browser in the phone app.
- `SaveFile` takes at most `SAVE_FILE_MAX` bytes; the Hub downloads it on the
  web and offers the share sheet in the phone app where it can share files.
