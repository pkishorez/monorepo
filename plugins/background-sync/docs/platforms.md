# Platforms

How each implementation keeps the outbox rules: sent at least once with
`Idempotency-Key`, retried with backoff for 10 attempts, oldest first, and
kept across restarts. It also covers what each platform cannot do.

## Web and PWA

- **Store.** IndexedDB database `kestack-background-sync`, object store
  `jobs`, keyed by job id. The page and the service worker share it. An
  enqueue with a taken id fails inside the same transaction, so two tabs
  cannot both add it. When another tab needs a newer version of the database,
  this one closes its own and opens it again at the next call.
- **Order.** Oldest first, by the time a job was added. Two jobs added by one
  page in the same millisecond are given different times, so they keep their
  order.
- **One sender.** A context sends only while it holds the Web Lock
  `kestack-background-sync`, so the page and the worker never send the same
  job at once. Without Web Locks, sends are serialized only within one
  context.
- **Crash recovery.** A job is marked `sending` before its request and
  settled after. The lock holder is the only sender, so a job still
  `sending` when a drain takes the lock was cut off by a reload or crash. It
  goes back to `pending` and is sent again. The server's idempotency check
  absorbs the repeat.
- **One bad job.** When storage fails for one job, the drain goes on with the
  rest.
- **The reply** is read to its end and dropped, so the browser can free the
  connection.
- **Changes.** Every write is announced on BroadcastChannel
  `kestack-background-sync`. The page relays changes from the worker to
  `changes`.
- **Retries.** The backoff and the attempt count are kept in the job, not in
  the browser. A drain sends only jobs whose backoff has ended; `flush`
  sends them all. While the browser reports itself offline, drains send
  nothing and spend no attempts. A request that does not answer within 60 s
  counts as a network error.
- **With Background Sync** (Chromium): after an enqueue, the page registers
  the sync tag `kestack-background-sync`. The worker plugin drains on that
  event and waits out backoffs ending within 60 s. If jobs are still
  pending, it rejects the event's `waitUntil` promise, so the browser fires
  the sync again later, on its own schedule (minutes apart, a few times).
  `support` is `Background` via `BackgroundSync`.
- **Asking for `support` registers a sync.** A browser may have the API and
  still refuse it, so trying is the only way to know. The sync only asks the
  worker to drain, and with an empty outbox that ends at once.
- **Without it** (Safari, Firefox, and the iOS home-screen PWA): only the
  page sends, while it is open. `support` is `WhileOpen`,
  `BrowserLacksBackgroundSync`.
- **Either way**, the page drains right after an enqueue, on load, on
  `online`, when it becomes visible, and when the next backoff ends; while
  offline it sets no timer and waits for `online`. The outbox lock keeps the
  page and the worker from sending the same job.
- **When the sync event fires is the browser's choice.** Desktop Chrome
  fires it as soon as the network is back, even with every tab closed.
  Chrome on Android, in the background, may not fire it at all until
  Chrome is opened again (on an Android 16 emulator it had not fired 24
  minutes after the network came back, and fired at once when Chrome
  returned). The job is safe in the outbox and is sent then, exactly once.
  For work that must go out with the app closed on Android, use the
  Capacitor app: WorkManager sent it within seconds. If the worker plugin is missing,
  jobs are still sent the next time the app is open.

## Desktop

There is no desktop version: the desktop app runs the web one. Electron
has the Background Sync API but refuses every registration ("Background
Sync is disabled"), so jobs are sent by the page while the window is
open, and on every launch, and `support` is `WhileOpen`, `DesktopApp`.

## iOS

- **Store.** `Application Support/kestack-background-sync/jobs.json`, written
  atomically. Each body is saved to a file under `bodies/`, because
  background sessions upload only from files.
- **Sending.** Each job is sent as an upload task on the background
  `URLSession` `kestack.background-sync`. The system runs it when the
  network allows, even while the app is suspended or after the system ended
  it. A retry is a new task with `earliestBeginDate` set to the end of its
  backoff, so retries also happen without the app running.
- **One task per job.** A task's `taskDescription` is its job id. At launch,
  the plugin adopts the tasks `getAllTasks` still reports before it starts
  any new one. A job left `sending` with no task goes back to `pending`. A
  late result from a task that was replaced or cancelled is ignored.
- **Retries.** The delegate applies the rules on each completion. Pending
  jobs without a task are started on plugin load, on app foreground, and
  when `NWPathMonitor` reports the network back. `flush` cancels tasks still
  waiting out a backoff and starts each one again once its cancellation
  lands, so two tasks never send one job at once.
- **Relaunch.** Forward
  `application(_:handleEventsForBackgroundURLSession:completionHandler:)` to
  `BackgroundSyncPlugin.handleEvents(identifier:completionHandler:)`, as in
  the README. Otherwise results that arrive while the app is not running
  are seen only at the next launch.
- **Limits.** If the user force-quits the app from the app switcher, the
  system cancels its background tasks. The jobs stay `pending` on disk and
  are sent at the next launch. Low Power Mode and Background App Refresh
  settings can delay sending.

## Android

- **Store.** `files/kestack-background-sync/jobs.json`, written to a
  temporary file and renamed. The plugin and the worker share it in the
  app process.
- **Sending.** Each job is its own unique WorkManager work,
  `kestack-background-sync:<id>`. It is enqueued with `KEEP`, needs a
  `CONNECTED` network, and uses exponential backoff. The worker sends the
  job with `HttpURLConnection` and maps the result to `sent`, a retry, or
  `failed`. A retry returns `Result.retry()`.
- **Backoff.** WorkManager does not allow a backoff under 10 s, so Android
  retries after 10 s, 20 s, 40 s, and so on. The job's attempt count and the
  10-attempt limit are its own.
- **Crash recovery.** On plugin load, a job left `sending` with no running
  work goes back to `pending`. Every open job without queued work is queued
  again with `KEEP`, which never adds a second copy.
- **Changes** reach JavaScript while the plugin is loaded. Changes made while
  the app is closed are seen through `list` and `get`.
- **Limits.** Doze and App Standby buckets can postpone work. A user's
  "Force stop" cancels it until the app is opened again.
