# @kestack/plugin-share-target

Links other apps share to yours as an Effect service: a share extension on iOS, a SEND intent on Android, each link kept until the app takes it, and a reason everywhere else.

## Big picture

A person reading something in another app taps Share and picks yours. This
package is one Effect service, `ShareTarget`, whose `support` says whether
the app can receive that and carries the links. Each link is saved by native
code before the page sees it, and stays until the page calls `taken`, so a
link shared while the app was closed, or while the page was loading, is
never lost.

`support` is `Receives` in the iOS and Android apps, `via` the
`ShareExtension` or the `SendIntent`, with `waiting`, `taken` and
`received`. Everywhere else it is `Unavailable`: `Browser`, `DesktopApp`
or `AppLacksPlugin`. Shared text often wraps the link in words, so the
service keeps only the first web link in it, and forgets a share that has
none.

iOS needs a share extension, which lives in a target of its own;
`scripts/add-share-extension.rb` adds it to the app's project once, with the
App Group both targets save in. Android needs a SEND intent filter on the
main activity. Both are in [docs/platforms.md](./docs/platforms.md).

Every package in `platform/shell/plugins/` has the same shape:
[ADR 0018](../../../../docs/adr/0018-a-device-capability-is-one-effect-service-the-platform-picks-the-code.md),
[ADR 0020](../../../../docs/adr/0020-a-capability-says-what-it-can-do-here-as-its-own-tagged-union.md)
and [docs/plugins.md](../../../../docs/plugins.md).
How this one is split, and where a change goes, is in
[docs/story.md](./docs/story.md).

## Install

```sh
pnpm add @kestack/plugin-share-target @kestack/web-platform @capacitor/core effect
```

- `@capacitor/core`: registers the plugin, native in the apps and a stub in a
  browser.
- `@kestack/web-platform`: `plugin()` picks the version and `platform()`
  says where the page runs.
- `effect`: the service and its methods are Effect values.

## Exports

### `@kestack/plugin-share-target`

| Export              | What it does                                                                         |
| ------------------- | ------------------------------------------------------------------------------------ |
| `ShareTarget`       | The service: `support` says whether other apps can share links here, and gives them. |
| `ShareTarget.layer` | Provides the service over the ShareTarget plugin, native in the apps.                |
| `SharedLink`        | The Schema of one shared link: its id, its URL and when it arrived.                  |
| `linkIn`            | The first web link in shared text, or null.                                          |

## Usage

### Take every link shared to the app

The page takes the links waiting since it last ran, then each new one, and
says it took each once it has kept it somewhere of its own. Adapted from
Connect's Hub.

```ts
import { ShareTarget } from '@kestack/plugin-share-target';
import { Effect, Stream } from 'effect';

const links = Effect.gen(function* () {
  const support = yield* (yield* ShareTarget).support;
  if (support._tag !== 'Receives') return; // support.reason says why
  const take = (link: { id: string; url: string }) =>
    Effect.andThen(open(link.url), support.taken(link.id));
  yield* Effect.forEach(yield* support.waiting, take);
  yield* Stream.runForEach(support.received, take);
});
```

- `waiting` reads what native code saved, oldest first: shares made while
  the app was closed.
- `received` gives each link shared while the app runs.
- A link stays saved until `taken`, so a crash between the two gives it
  again.
