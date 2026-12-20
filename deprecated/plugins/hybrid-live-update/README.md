# @hybrid/live-update

Hybrid's own Android-only plugin: a timer as a Live Update, an ongoing notification Android counts down with the app in the background or closed.

## Big picture

Android draws an ongoing notification itself, so it goes on with the app
closed. A page cannot post one, so this timer is a plugin only Hybrid's Android
app has. Anywhere else the service says it is unavailable, and why. Why an app
keeps a plugin of its own is in
[docs/plugins.md](../../../../docs/plugins.md).

It is two small files in `src/`, beside the Java code. `plugin.ts` says what
the page may ask for, `service.ts` is what the app calls, and `android/`
answers it. A new thing to ask for starts in `plugin.ts`; how the notification
looks is in `android/`.

## Install

It is private to Hybrid: add `"@hybrid/live-update": "workspace:*"`.

## Exports

### `@hybrid/live-update`

| Export            | What it does                                                                                                       |
| ----------------- | ------------------------------------------------------------------------------------------------------------------ |
| `LiveUpdate`      | The Service: its `support` says whether the timer can show here, and holds `start` and `end`, or `request` to ask. |
| `LiveUpdateError` | The error when the timer could not be started or ended.                                                            |
| `supportOf`       | The support from whether the app carries the plugin, and the plugin to ask when it does.                           |

## Usage

### Ask, then count down in a notification

The page asks what Android allows, asks the person when they have not answered yet, and starts the timer.

```ts
import { Effect } from 'effect';
import { LiveUpdate } from '@hybrid/live-update';

const start = (title: string, seconds: number) =>
  Effect.gen(function* () {
    const now = yield* (yield* LiveUpdate).support;
    const support = now._tag === 'NeedsPermission' ? yield* now.request : now;
    if (support._tag !== 'Ready') return yield* Effect.fail(support._tag);
    yield* support.start({ title, endsAt: Date.now() + seconds * 1000 });
  }).pipe(Effect.provide(LiveUpdate.layer));
```

- `request` shows Android's prompt, and answers with the support after it.
- `Denied` means the person turned Hybrid's notifications off.
- A start takes the place of any timer already shown.
