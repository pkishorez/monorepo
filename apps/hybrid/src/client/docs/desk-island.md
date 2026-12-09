## What it is

A small black pill at the top of the screen, over every app, counting
down a timer you start in Hybrid. It belongs to the desktop app alone:
Hybrid's own plugin, in `apps/hybrid/plugins/desk-island`, that only the
desktop app's main process runs.

## Why it matters

- It shows the app's life outside its window. Start a timer, switch to
  another app or close Hybrid's window, and the pill keeps counting: the
  app runs on without a window while the pill is up.
- One click brings Hybrid back, opening its window again if it was
  closed.
- It's how an app adds something only one platform can do, without a
  shared package and without touching `shell.config.ts`: a folder in the
  app's `plugins/`, and a line in its `package.json`.

## What it can do

- **Start** a timer, with what it's for and how long, in place of any
  shown already.
- **Keep counting** with Hybrid in the background, behind full-screen
  apps, and on every desktop.
- **Bring Hybrid back** when clicked, without ever taking focus on its
  own.
- **End** early from the page, or go away by itself a few seconds after
  it runs out.

## Limits

- Only in the desktop app. A browser can't draw outside its tab, and the
  phone apps have their own: Live Activity on iOS, Live Update on Android.
- Quitting Hybrid takes the pill with it.
- It sits on the screen the pointer was on when it started.
