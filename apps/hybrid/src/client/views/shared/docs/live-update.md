## What it is

A timer you start in Hybrid that Android shows as an ongoing
notification, counting down by itself. It asks Android to promote it to
a Live Update: the top of the shade, the Lock Screen, and a chip in the
status bar, on the phones whose Android offers them. It belongs to the Android app alone: Hybrid's
own plugin, in `apps/hybrid/plugins/live-update`, with its Java beside
its TypeScript.

## Why it matters

- It shows the app's life after it leaves the screen. Go home, lock the
  phone, or swipe Hybrid away: Android keeps the countdown going,
  because it draws it, not the app.
- A tap on it opens Hybrid again.
- It's how an app adds what only Android can do: a folder in the app's
  `plugins/` and a line in its `package.json`. `cap sync` builds the
  Java in, with no change to the Android project by hand.

## What it can do

- **Ask** for notifications, when Start is pressed and never before.
- **Start** a timer, with what it's for and how long, in place of any
  shown already.
- **Keep counting** in the notification and the status bar chip, with
  the app in the background or closed.
- **End** early from the page, or go away by itself when the time is up.

## Limits

- Only in the Android app. The iOS app has Live Activity, and the
  desktop app Desk Island.
- Where Android doesn't promote it, it's a plain ongoing notification,
  with the same countdown but no status bar chip. Android 16's first
  release, as on the emulator, doesn't yet.
- The person can turn Hybrid's notifications, or its Live Updates, off
  in Settings.
