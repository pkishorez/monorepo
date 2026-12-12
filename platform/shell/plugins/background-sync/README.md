# @kestack/plugin-background-sync

A durable HTTP outbox: requests queued once are sent when the network allows, through the service worker in a PWA, URLSession on iOS and WorkManager on Android.

## Big picture

An app that saves a form, a like or a log line while the phone is in a
tunnel should not lose it, and should not make the user wait. This package
is one Effect service, `BackgroundSync`, over one plugin contract. The app
enqueues a request with an id it chooses and moves on. The job is kept on
disk and sent when the network allows. Jobs survive reloads, app kills and
reboots. The platform picks the implementation: the web one in a browser,
a PWA or the desktop app, native code inside the Android or iOS app. The app never checks which
platform it runs on.

Every platform follows the same rules. A job is sent **at least once**, with
its id in the `Idempotency-Key` header, so the server can drop repeats. A 2xx
reply makes the job `sent`. A network error, 408, 429 or 5xx keeps it
`pending` and retries with exponential backoff (1 s base, 5 min cap) for up
to 10 attempts, then makes it `failed`. Any other status fails it at once.
Jobs go oldest first, and a failing job never holds back the rest. Sent and
failed jobs stay until `remove`, so the UI can show them. `changes` streams
every state change, from the page, the service worker or native code.

On the web the outbox is an IndexedDB store shared by the page and the
service worker plugin (`./worker`). It is guarded by a Web Lock, so the
two never send the same job at once. iOS uses background `URLSession`
upload tasks, and Android uses WorkManager. Each platform's mechanics,
limits and setup are in [docs/platforms.md](./docs/platforms.md). The Safari
PWA on iOS has no Background Sync, so there jobs are sent only while the app
is open. So does the desktop app, whose Electron disables Background Sync.
`support` says which: `Background` and `via` what, or `WhileOpen` and why
not.

It plugs into [`@kestack/web-platform`](../../../web-platform)'s
service worker as a worker plugin. Its sibling
[`@kestack/plugin-background-download`](../background-download) does the
same for large downloads.

Every package in `platform/shell/plugins/` has the same shape and rules:
[ADR 0018](../../../../docs/adr/0018-a-device-capability-is-one-effect-service-the-platform-picks-the-code.md)
says why, and [docs/plugins.md](../../../../docs/plugins.md)
shows the layout and how to add one.
How this one is split, and where a change goes, is in
[docs/story.md](./docs/story.md).

## Install

```sh
pnpm add @kestack/plugin-background-sync @kestack/web-platform @capacitor/core effect
```

- `@capacitor/core`: runs the native version on iOS and Android, and the
  web version's plugin class.
- `@kestack/web-platform`: `plugin()` picks the version for where the page
  runs.
- `effect`: the service, its errors and the `changes` stream are Effect values.

## Exports

### `@kestack/plugin-background-sync`

| Export                 | What it does                                                                                            |
| ---------------------- | ------------------------------------------------------------------------------------------------------- |
| `BackgroundSync`       | The outbox service: `support`, `enqueue`, `get`, `list`, `remove`, `flush` and the `changes` stream.    |
| `BackgroundSync.layer` | Provides the service over the Capacitor plugin and starts sending pending jobs when it is built.        |
| `SyncError`            | The error `enqueue` fails with: `reason` is `Exists` for a taken id and `Failed` for a refused request. |
| `SyncSupport`          | The Schema of `support`: `Background` with `via`, or `WhileOpen` with a `reason`.                       |

### `@kestack/plugin-background-sync/worker`

| Export    | What it does                                                                                                                                             |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `default` | The service-worker plugin: drains the outbox on the `kestack-background-sync` sync event, and fails the event if jobs remain so the browser tries again. |

## Usage

### Queue a request and watch it go

The app enqueues with its own id, such as the id of the record being saved,
and reads progress from `changes`. Enqueueing the same id twice fails with
`Exists` rather than sending twice.

```ts
import { BackgroundSync } from '@kestack/plugin-background-sync';
import { Effect, Stream } from 'effect';

const save = (note: { id: string; text: string }) =>
  Effect.gen(function* () {
    const sync = yield* BackgroundSync;
    return yield* sync.enqueue({
      id: `note-${note.id}`,
      url: 'https://api.example.com/notes',
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(note),
    });
  });

const watch = Effect.gen(function* () {
  const sync = yield* BackgroundSync;
  yield* sync.changes.pipe(
    Stream.runForEach((job) =>
      Effect.log(`${job.id}: ${job.state} after ${job.attempts} attempt(s)`),
    ),
  );
});

Effect.runFork(
  Effect.all([save({ id: '1', text: 'hi' }), watch], { concurrency: 2 }).pipe(
    Effect.provide(BackgroundSync.layer),
  ),
);
```

- `enqueue` resolves as soon as the job is on disk, still `pending`.
- `changes` adds a plugin listener when it is run and removes it when the
  stream ends.
- `flush` tries every pending job now, even one waiting out its backoff.

### Send from the service worker

In a PWA built on `@kestack/web-platform`, add the worker plugin so jobs are
sent after the page closes.

```ts
// vite.config.ts
app({ pwa: { plugins: ['@kestack/plugin-background-sync/worker'] } });

// or, in an app-owned src/sw.ts
import backgroundSync from '@kestack/plugin-background-sync/worker';
import { runServiceWorker } from '@kestack/web-platform/pwa/worker';

runServiceWorker({ plugins: [backgroundSync] });
```

- The page registers the `kestack-background-sync` sync tag after each
  enqueue. The worker drains on that event and waits out backoffs shorter
  than a minute.
- If jobs are still pending, the event fails, so the browser fires it again
  later.
- The page also sends on load, when the network comes back and when it is
  shown again. A missing worker plugin, or a browser without Background
  Sync, only means jobs wait until the app is open.

### Forward background session events on iOS

The system can relaunch the app to finish uploads. Forward those events from
the app's `AppDelegate`:

```swift
import BackgroundSyncPlugin

func application(
  _ application: UIApplication,
  handleEventsForBackgroundURLSession identifier: String,
  completionHandler: @escaping () -> Void
) {
  if BackgroundSyncPlugin.handleEvents(identifier: identifier, completionHandler: completionHandler) {
    return
  }
  completionHandler()
}
```

- `handleEvents` returns false, without calling the handler, for another
  package's session, so several packages can be chained.
- Android needs no setup: WorkManager is initialized by its own manifest
  entry.
