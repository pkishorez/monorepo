# The story of the desktop shell

The desktop shell has one job: put an app's live site in a window of its own,
and let it do what a browser tab cannot. You open Hybrid from the Dock. The
page is the same one the browser shows, and its timer sits over every app.

## The parts

```text
plugin               how a plugin's desktop half is written
app                  what runs on the person's computer
  main               opens the window and runs the plugins
  preload            the only way the page can reach the desktop
  contract           the messages those two send each other
cli                  builds, runs and packages the app
```

## How they work together

`cli` reads the app's `shell.config.ts`. It finds the desktop half of every
plugin the app depends on, and bundles two scripts with them: one from `main`
and one from `preload`. It names those two by their package subpath, so it
imports neither.

When the app starts, `main` makes each plugin and opens a window on the site.
Before the page's own code runs, Electron runs `preload` in that window, and it
puts `kestackShell` on the page. The page asks it for a plugin's method.
`preload` sends the ask to `main`, which runs the method and answers. When a
plugin has news, it goes the other way, as an event.

```text
page ──► kestackShell ──► preload ──► main ──► a plugin's desktop half
```

`contract` holds the names of those messages, and what `main` tells `preload`
at the start: the operating system, the build and the plugins there are.

## The door

A part uses only the parts below it, and `contract`, which is open to what is
beside it. One more part is used from beside, so it is a door, named in
[monoverse.json](../monoverse.json):

- **plugin**: a plugin's package writes its desktop half with it, and `app`
  runs that half. It is what `@kestack/desktop-shell` exports.

There are no exceptions.

## What keeps the page safe

The page comes from the network, so it gets as little as it can:

- It runs isolated and sandboxed, with no Node. `preload` gives it
  `kestackShell` and nothing else of Electron.
- `main` answers a call only when it comes from the site's own origin, in a
  window's main frame. A frame inside the page is refused.
- The window stays on the site. A link elsewhere opens in the system browser.
  Only the site's own pages, and files the page made itself (`blob:`), open in
  a plain window of their own.
- Only an allowlist of permissions (configurable via `shell.desktop.permissions`)
  is granted, and only to the site's own origin, both when a page asks for one
  and when it checks if it has one.

## Why it does what it does

**Starting**

- Everything an app keeps goes by its id: its folder, its one running copy and
  its scheme. So two apps made with this shell never mix. The folder is set
  before the app asks if it is the only copy, because Electron keeps that lock
  in the folder.
- The site uses Electron's default session, which is kept on disk. So its
  service worker, caches and cookies are there after a restart.
- A plugin for other operating systems is never made, so its native code never
  loads where it cannot run.

**Sign-in and links**

- The system browser's sign-in ends on the app's scheme, such as
  `app.example.notes://signed-in`. macOS hands that URL to the running app
  (`open-url`). Windows and Linux start the app again with the URL among its
  arguments, and the first copy gets them (`second-instance`).
- A URL can come before any plugin listens. It is kept for the first one that
  does.
- An app that is not packaged is just Electron with a folder. So on Windows and
  Linux it is registered with the path of that folder too.

**The window**

- On macOS, closing the window leaves the app running, as Mac apps do. Work in
  `main`, such as a download, goes on. The Dock icon opens the window again.
- The shell has one page of its own. It shows when the site cannot be reached
  and its service worker has nothing yet, which is the first launch with no
  network. A page that fails in any other way is left alone.

**The bundle**

- `preload` is one CommonJS file, because a sandboxed preload script must be.
- Everything but Electron and Node's own modules is bundled in. So the folder
  runs, and is packaged, with no `node_modules`.
- In this repository the command runs from `src/`, with every workspace package
  read from source, so a change needs no build
  ([ADR 0017](../../../../docs/adr/0017-dev-reads-every-workspace-package-from-source.md)).
  Published, only `dist/` is there, and it runs that.

## Where a change goes

| A change like this                           | goes here                       |
| -------------------------------------------- | ------------------------------- |
| Plugins can ask for something new of the app | `plugin`, then `app/main`       |
| The window remembers its size                | `app/main`                      |
| Another reason to show the offline page      | `app/main`                      |
| The page learns something new before it runs | `app/contract`, then both sides |
| `kestackShell` does something new            | `app/preload`                   |
| The packaged app is signed                   | `cli`                           |
