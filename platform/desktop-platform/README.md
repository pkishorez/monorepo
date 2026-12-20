# @kestack/desktop-platform

The desktop shell of a kestack app: an Electron window on the website it carries, with the desktop half of every plugin it depends on, made from its one app.config.ts.

## Big picture

A kestack app is one website. Its desktop app is an Electron window on a
copy of that website, built with it and served at `app://<id>/`, so it
opens at once and offline. `@kestack/plugin-web-update` keeps the copy up to
date: its desktop half downloads a newer version and asks the shell to serve
it
([ADR 0031](../../docs/adr/0031-a-native-app-updates-its-own-copy-of-the-website.md)).

What the web cannot do, the shell's main process does: each plugin the
app depends on may have a desktop version (`./desktop`, named under
`kestack.plugin` in its package.json), which implements the same
plugin contract as its Swift and Java versions. The page calls it through
`nativePlugin()` from `@kestack/web-platform/plugins`, over the one bridge a
preload script puts on its window, `kestackShell`. Nothing else of Electron
or Node reaches the page.

The window stays on the site: other links open in the system browser, only
the site's page may call the shell and only an allowlist of permissions is
granted to the site. The app is registered for its scheme (its id), so the
system browser's sign-in comes back to it. It is made from the same
`app.config.ts` as [`@kestack/mobile-platform`](../mobile-platform); how plugins,
platforms and shells fit together is in
[docs/plugins.md](../../docs/plugins.md), and end-to-end setup is in
[SKILL.md](./SKILL.md). How this one is split, and where a change goes, is in
[docs/story.md](./docs/story.md).

## Install

```sh
pnpm add -D @kestack/desktop-platform electron vite
pnpm add @kestack/web-platform
```

- `electron`: what the desktop app runs on, and the binary `dev` starts.
- `vite`: bundles the main process and the preload script.
- `@kestack/web-platform`: `defineApp`, and finding each plugin's desktop half.

## Exports

### `@kestack/desktop-platform`

| Export          | What it does                                                                                      |
| --------------- | ------------------------------------------------------------------------------------------------- |
| `desktopPlugin` | Makes a plugin's desktop version of a plugin, from its name, its methods and the OSes it runs on. |
| `DesktopOs`     | `macos`, `windows` or `linux`.                                                                    |

### `@kestack/desktop-platform/main`

| Export  | What it does                                                                           |
| ------- | -------------------------------------------------------------------------------------- |
| `start` | Starts the shell: the app, its window on the site, its plugins and the bridge to them. |

### `@kestack/desktop-platform/preload`

The preload script the CLI bundles. It exports nothing: it puts
`kestackShell` on the page's window.

## Usage

### Run and package an app's desktop app

With a `app.config.ts` (see [`@kestack/mobile-platform`](../mobile-platform)), the
CLI does the rest, in the app's folder:

```sh
pnpm kestack-desktop dev       # build into .shell/desktop, run it with Electron
pnpm kestack-desktop build     # only build
pnpm kestack-desktop package   # make the app a person installs, in .shell/desktop-app
pnpm kestack-desktop package --platform darwin --arch arm64 --sign
SHELL_URL=https://pr12-notes.example.app pnpm kestack-desktop dev
```

- Build the website first: the app carries `dist/`, or `--dist`.
- Its updates come from `--url`, else `SHELL_URL`, else the config's `url`.
- Each plugin's desktop half is found in the app's direct and transitive `dependencies`; none is listed.
- `defineDesktop` in `app.config.ts` holds `build`, and optionally `icon`, `updateUrl` (the download page `AppUpdate.openStore` opens), the window's size, the permissions allowlist and the macOS category.
- Each desktop half gets `carried` in its context: the version of every plugin with a desktop half the app is built with.
- Each desktop half gets `website` too: the site's `url`, the `builtIn` folder the app carries, and `serve(folder)`, which serves another folder and reloads every window.
- Keep `.shell/` out of git.

### Write a plugin's desktop version

```ts
// platform/plugins/<name>/src/desktop/desktop.ts
import { shell } from 'electron';
import { desktopPlugin } from '@kestack/desktop-platform';
import { type GreeterPlugin, PluginError } from '../contract/index.ts';

export default desktopPlugin<GreeterPlugin>('Greeter', ({ dataDir, emit }) => ({
  support: () => Promise.resolve({ available: true }),
  hello: async ({ name }) => {
    if (name === '') throw new PluginError('Failed', 'No name.');
    emit('greeted', { name });
    return { text: `Hello, ${name}` };
  },
}));
```

- A thrown value's `code` reaches the page's service with its message.
- `emit` reaches the page's `addListener` on that event.
- `dataDir` is the plugin's own folder, kept across launches, and `shell` the
  app's `app.config.ts`.
- `onOpenUrl` hears the URLs the app is opened with on its scheme, such as where
  the system browser's sign-in ends. Call what it returns to stop.
- `onQuit` registers cleanup (closing child windows, timers or handles) run
  before Electron quits. Call what it returns to unregister.
- `focus` brings the app's window to the front.
- For some operating systems only, pass them: `desktopPlugin(name, make, { os: ['macos'] })`.
  Elsewhere the shell never calls `make`, and the page gets the web version,
  whose `support` says why it cannot work. Load native code inside `make`.
