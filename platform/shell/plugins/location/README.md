# @kestack/plugin-location

Where the device is, as an Effect service: asks the person first, then reads a position once or as it moves, through Core Location, Android's location services or the browser.

## Big picture

Maps, nearby places and check-ins start from where the person is. This
package is one Effect service, `Location`, whose `support` says whether the
app may read the position yet and, once it may, carries the methods that
read it. The page asks when the person presses something they understand,
not as the app opens, and never checks the platform itself.

`support` is read afresh each time and is one of four variants. `Ready`
has `current`, one position, and `watch`, a Stream of positions as the
device moves. `NeedsPermission` has `request`, which shows the system's
prompt and answers with the new `support`. `Denied` means the person said
no, and only they can change it in settings. `Unavailable` says why there is
no location: `BrowserLacksGeolocation` (no Geolocation API, or a page not
on https), `ServicesOff` (location services switched off) or
`AppLacksPlugin`. A read that fails after that fails with `LocationError`,
whose `reason` is `Denied`, `NoFix`, `Timeout`, `ServicesOff` or `Failed`.

The native version is Capacitor's own `@capacitor/geolocation`, which the
app installs; the web version is ours, and the desktop app runs it too.
Each platform's setup and limits are in
[docs/platforms.md](./docs/platforms.md). It reads the position only while
the app is open; tracking with the app closed is a different plugin.

Every package in `platform/shell/plugins/` has the same shape and rules:
[ADR 0018](../../../../docs/adr/0018-a-device-capability-is-one-effect-service-the-platform-picks-the-code.md)
says why, [ADR 0020](../../../../docs/adr/0020-a-capability-says-what-it-can-do-here-as-its-own-tagged-union.md)
explains `support`, and [docs/plugins.md](../../../../docs/plugins.md)
shows the layout.
How this one is split, and where a change goes, is in
[docs/story.md](./docs/story.md).

## Install

```sh
pnpm add @kestack/plugin-location @kestack/web-platform @capacitor/core effect
```

- `@capacitor/core`: registers the plugin, native in the apps and web in a
  browser.
- `@capacitor/geolocation` (optional): the native version for the iOS and
  Android apps. Without it the apps use their web view's Geolocation API.
- `@kestack/web-platform`: `plugin()` picks the version and `platform()`
  says where the page runs.
- `effect`: the service, its error and the `watch` stream are Effect values.

## Exports

### `@kestack/plugin-location`

| Export           | What it does                                                                                              |
| ---------------- | --------------------------------------------------------------------------------------------------------- |
| `Location`       | The service: `support` says whether the position can be read yet and carries the methods that read it.    |
| `Location.layer` | Provides the service over the Geolocation plugin, native in the apps and web in a browser or the desktop. |
| `LocationError`  | The error a read fails with; `reason` is `Denied`, `NoFix`, `Timeout`, `ServicesOff` or `Failed`.         |
| `Position`       | The Schema of a position: latitude, longitude, accuracy in metres, altitude, speed, heading and time.     |

## Usage

### Ask, then read where the device is

When the person presses "Use my location", ask if not asked yet, then read
one position. Adapted from `apps/hybrid`'s Location page.

```ts
import { Location } from '@kestack/plugin-location';
import { Effect } from 'effect';

const here = Effect.gen(function* () {
  const location = yield* Location;
  const support = yield* location.support;
  const after =
    support._tag === 'NeedsPermission' ? yield* support.request : support;
  if (after._tag !== 'Ready') return after; // Denied, or Unavailable and why
  return yield* after.current({ precise: true, timeoutMillis: 10_000 });
});

Effect.runFork(
  here.pipe(
    Effect.tap((result) => Effect.log(result)),
    Effect.catchTag('LocationError', (error) => Effect.log(error.reason)),
    Effect.provide(Location.layer),
  ),
);
```

- `request` shows the system's prompt once; after a no, `support` is
  `Denied` and the app cannot ask again.
- `precise` uses GPS rather than Wi-Fi and cell towers: closer, slower,
  and harder on the battery. It is off by default.
- `timeoutMillis` defaults to 15 seconds. Every read asks for a fresh fix,
  never a cached one.

### Follow the device as it moves

`watch` is a Stream: each new position is an element, and stopping the
stream stops the watch.

```ts
import { Location } from '@kestack/plugin-location';
import { Effect, Stream } from 'effect';

const follow = Effect.gen(function* () {
  const support = yield* (yield* Location).support;
  if (support._tag !== 'Ready') return;
  yield* support.watch().pipe(
    Stream.take(10),
    Stream.runForEach((position) =>
      Effect.log(
        `${position.latitude}, ${position.longitude} ±${position.accuracy} m`,
      ),
    ),
  );
});
```

- The watch starts when the stream runs and is cleared when it ends, is
  interrupted or fails.
- A device error ends the stream with `LocationError`.
- `Position` is plain data, so a page can keep the last few in its Model.
