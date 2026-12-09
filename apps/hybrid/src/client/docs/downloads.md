## What it is

A download the system carries on with after the app is left or closed: a
film for a flight, a map for offline, a big file the person shouldn't have
to wait for. The app starts it, then follows its progress and gets the
file when it's done.

## Why it matters

- People leave apps. A download that stops when they do has to start over,
  or never finishes.
- The file stays on the device, so it opens with no network.
- One service hides four very different systems behind the same calls.

## What it can do

- **Start** a download with an id the app picks, so it's never started
  twice.
- **Follow** every change as it happens: queued, running, done, failed.
- **Cancel** one, or **remove** it with its file.
- **Open** a finished file in the page, in a video tag, a link or a fetch.

## Limits

- Safari and Firefox have no Background Fetch, so there a download runs
  only while the page is open. It picks up where it stopped.
- On Windows and Linux the desktop app quits with its last window, and its
  downloads pause until it opens again.
- The browser or the system may hold a download until there's Wi-Fi or
  enough battery.
- A file read into the page in the iOS app is held in memory, so very large
  ones are better played from the native side.
