# The story of Live Status

Live Status shows ongoing work outside the app while a person is doing something else: downloads in progress, active threads, focus timers, or multi-step jobs.

## The parts

```text
contract      the four status shapes and plugin methods every version agrees on
shared        pure formatting and group-folding helpers
service       the Effect service an app calls
  browser     cross-tab in-app store and hidden-tab notifications
desktop       floating pill over every window and dock progress bar
ios           ActivityKit Live Activity widget + local-notification fallback
android       Android 16 promoted Live Updates and ongoing notifications
```

## How they work together

App code calls `LiveStatus.upsert` and `LiveStatus.end` with plain data. On iOS, `LiveStatusManager` folds grouped items into slots and updates `ActivityKit` Live Activities (or posts local notifications when Live Activities are unavailable). On Android, `LiveStatusManager` renders promoted ongoing notifications with progress bars, chronometers, or inbox lists. On desktop, Electron draws a compact floating pill and updates the dock bar. On the web, `LiveStatusWeb` syncs entries across tabs via `BroadcastChannel`.

Sibling native plugins (such as `BackgroundDownload`) post directly to `LiveStatusManager` in Swift and Java so minimized downloads keep updating the Lock Screen even while JavaScript is suspended.
