# @hybrid/desk-island

Hybrid's own desktop-only plugin: a small pill over every app, at the top of the screen, counting down a timer while Hybrid sits in the background or its window is closed.

## Big picture

A browser cannot draw outside its tab, so this timer is a plugin only Hybrid's
desktop app has, run by [`@kestack/desktop-platform`](../../../../platform/desktop-platform).
Anywhere else the service says it is unavailable, and why. Why an app keeps a
plugin of its own is in [docs/plugins.md](../../../../docs/plugins.md).

It is three small parts, all in `src/`. `plugin.ts` says what the page may ask
for. `service.ts` is what the app calls. `desktop.ts` draws the pill, in the
desktop app's main process, and the service never loads it. A new thing to ask
for starts in `plugin.ts`; how the pill looks and behaves is in `desktop.ts`.

The pill is a window of its own, over every app and on every desktop. It never
takes focus, so it never pulls the person out of what they are doing. It counts
down by itself, and while it is up the app runs on with no other window open.
Its page has no bridge to the app, so a click changes the page's title, which
the main process hears.

## Install

It is private to Hybrid: add `"@hybrid/desk-island": "workspace:*"`.

## Exports

### `@hybrid/desk-island`

| Export            | What it does                                                                                 |
| ----------------- | -------------------------------------------------------------------------------------------- |
| `DeskIsland`      | The Service: its `support` says whether the pill can show here, and holds `start` and `end`. |
| `DeskIslandError` | The error when the pill could not be shown or taken away.                                    |
| `supportOf`       | The support from whether the shell runs the plugin, and the plugin to call when it does.     |

### `@hybrid/desk-island/desktop`

| Export       | What it does                                |
| ------------ | ------------------------------------------- |
| `default`    | The desktop half, run by the desktop shell. |
| `islandPage` | The pill's page for a timer, as HTML.       |

## Usage

### Count down over every app

The page asks what the pill can do here, and starts it where it can.

```ts
import { Effect } from 'effect';
import { DeskIsland } from '@hybrid/desk-island';

const start = (title: string, seconds: number) =>
  Effect.gen(function* () {
    const support = yield* (yield* DeskIsland).support;
    if (support._tag === 'Unavailable')
      return yield* Effect.fail('Only in the desktop app.');
    yield* support.start({ title, endsAt: Date.now() + seconds * 1000 });
  }).pipe(Effect.provide(DeskIsland.layer));
```

- A start takes the place of any pill already shown.
- It shows on the screen the pointer is on, and a click brings Hybrid back.
- It goes away five seconds after the timer ends, or when the page calls `end`.
