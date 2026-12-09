# @kestack/desktop-shell

The desktop shell of a kestack app: an Electron window on its live site, with the desktop half of every capability it depends on, made from its one shell.config.ts.

## Big picture

A kestack app is one website. Its desktop app is an Electron window on
that live site, as a browser tab would be: the same origin, cookies and
service worker as the PWA and the mobile shells
([ADR 0019](../../docs/adr/0019-a-native-app-loads-the-live-site.md)).
Nothing of the site is bundled, so every deploy reaches the desktop app as
it reaches the PWA, and it works offline after its first launch.

What the web cannot do, the shell's main process does: each capability the
app depends on may have a desktop version (`./desktop`, named under
`kestack.capability` in its package.json), which implements the same
plugin contract as its Swift and Java versions. The page calls it through
`plugin()` from `@kestack/web-platform/capabilities`, over the one bridge a
preload script puts on its window, `kestackShell`. Nothing else of Electron
or Node reaches the page.

The window stays on the site: other links open in the system browser, only
the site's page may call the shell and only the site is granted
permissions. The app is registered for its scheme (its id), so the system
browser's sign-in comes back to it. It is made from the same
`shell.config.ts` as [`@kestack/mobile-shell`](../mobile); how capabilities,
platforms and shells fit together is in
[docs/capabilities.md](../../docs/capabilities.md).

## Install

```sh
pnpm add -D @kestack/desktop-shell electron vite
pnpm add @kestack/web-platform
```

- `electron`: what the desktop app runs on, and the binary `dev` starts.
- `vite`: bundles the main process and the preload script.
- `@kestack/web-platform`: `defineShell`, and finding each capability's desktop half.

## Exports

### `@kestack/desktop-shell`

| Export          | What it does                                                                                          |
| --------------- | ----------------------------------------------------------------------------------------------------- |
| `desktopPlugin` | Makes a capability's desktop version of a plugin, from its name, its methods and the OSes it runs on. |
| `DesktopOs`     | `macos`, `windows` or `linux`.                                                                        |

### `@kestack/desktop-shell/main`

| Export  | What it does                                                                           |
| ------- | -------------------------------------------------------------------------------------- |
| `start` | Starts the shell: the app, its window on the site, its plugins and the bridge to them. |

### `@kestack/desktop-shell/preload`

The preload script the CLI bundles. It exports nothing: it puts
`kestackShell` on the page's window.

## Usage

### Run and package an app's desktop app

With a `shell.config.ts` (see [`@kestack/mobile-shell`](../mobile)), the
CLI does the rest, in the app's folder:

```sh
pnpm kestack-desktop dev       # build into .shell/desktop, run it with Electron
pnpm kestack-desktop build     # only build
pnpm kestack-desktop package   # make the app a person installs, in .shell/desktop-app
SHELL_URL=https://pr12-notes.example.app pnpm kestack-desktop dev
```

- The app loads `--url`, else `SHELL_URL`, else the config's `url`.
- Each capability's desktop half is found in the app's `dependencies`; none is listed.
- Keep `.shell/` out of git.

### Write a capability's desktop version

```ts
// capabilities/<name>/src/desktop/desktop.ts
import { shell } from 'electron';
import { desktopPlugin } from '@kestack/desktop-shell';
import { type GreeterPlugin, PluginError } from '../plugin/index.ts';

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
- `dataDir` is the plugin's own folder, kept across launches.
- For some operating systems only, pass them: `desktopPlugin(name, make, { os: ['macos'] })`.
  Elsewhere the shell never calls `make`, and the page gets the web version,
  whose `support` says why it cannot work. Load native code inside `make`.
