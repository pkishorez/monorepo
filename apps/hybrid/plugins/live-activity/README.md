# @hybrid/live-activity

Hybrid's own iOS-only plugin: a timer in the Dynamic Island and on the Lock Screen, counted down by iOS with the app in the background or closed.

## Big picture

iOS draws a Live Activity itself, so it goes on with the app closed. A page
cannot ask for one, so this timer is a plugin only Hybrid's iOS app has.
Anywhere else the service says it is unavailable, and why. Why an app keeps a
plugin of its own is in [docs/plugins.md](../../../../docs/plugins.md).

It is two small files in `src/`, beside the Swift code. `plugin.ts` says what
the page may ask for, and `service.ts` is what the app calls. `ios/Plugin`
answers it, `ios/Widget` is what iOS draws, and `ios/Shared` is what those two
share. A new thing to ask for starts in `plugin.ts`; how the timer looks is in
`ios/Widget`.

## Install

It is private to Hybrid: add `"@hybrid/live-activity": "workspace:*"`.

## Exports

### `@hybrid/live-activity`

| Export              | What it does                                                                                  |
| ------------------- | --------------------------------------------------------------------------------------------- |
| `LiveActivity`      | The Service: its `support` says whether the timer can show here, and holds `start` and `end`. |
| `LiveActivityError` | The error when the timer could not be started or ended.                                       |
| `supportOf`         | The support from whether the app carries the plugin, and the plugin to ask when it does.      |

## Usage

### Count down in the Dynamic Island

The page asks what iOS allows, and starts the timer where it can.

```ts
import { Effect } from 'effect';
import { LiveActivity } from '@hybrid/live-activity';

const start = (title: string, seconds: number) =>
  Effect.gen(function* () {
    const support = yield* (yield* LiveActivity).support;
    if (support._tag !== 'Ready') return yield* Effect.fail(support._tag);
    yield* support.start({ title, endsAt: Date.now() + seconds * 1000 });
  }).pipe(Effect.provide(LiveActivity.layer));
```

- A start takes the place of any timer already shown.
- `TurnedOff` means the person turned Live Activities off for Hybrid, in Settings.
- `Unavailable` says why: `IosAppOnly`, or `IosTooOld` before iOS 16.2.
- `pnpm widget` adds the widget's target to Hybrid's Xcode project. It was run once.
