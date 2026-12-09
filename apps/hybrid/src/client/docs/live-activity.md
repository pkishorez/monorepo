## What it is

A timer you start in Hybrid that iOS shows in the Dynamic Island and on
the Lock Screen, counting down by itself. It belongs to the iOS app
alone: Hybrid's own plugin, in `apps/hybrid/plugins/live-activity`, with
its Swift code and its widget beside its TypeScript.

## Why it matters

- It shows the app's life after it leaves the screen. Go home, lock the
  phone, or swipe Hybrid away: iOS keeps the countdown going, because it
  draws it, not the app.
- A tap on it opens Hybrid again, where it left off.
- It's how an app adds what only iOS can do: a folder in the app's
  `plugins/`, a line in its `package.json`, and, for the widget iOS
  draws, one extension target added to the Xcode project by the plugin's
  own script.

## What it can do

- **Start** a timer, with what it's for and how long, in place of any
  shown already.
- **Keep counting** in the Dynamic Island, on the Lock Screen and on
  StandBy, with the app in the background or closed.
- **Stop at zero** when the time is up, still on screen until ended.
- **End** early from the page.

## Limits

- Only in the iOS app, on iOS 16.2 or later. The phones without a
  Dynamic Island show it on the Lock Screen only.
- The person can turn Live Activities off for Hybrid in Settings; the
  page then says so.
- iOS ends any Live Activity after eight hours, and leaves it on the Lock
  Screen for up to four more.
- It doesn't update from a server yet: a timer needs no pushes, as iOS
  counts it down.
