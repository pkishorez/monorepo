---
name: desktop-platform
description: Turn a @kestack/web-platform web app into a macOS, Windows, and Linux desktop app with @kestack/desktop-platform (the kestack-desktop CLI). Use when adding a desktop shell to an existing web-platform app, configuring window size/icon/permissions in app.config.ts, writing a plugin's desktop half with desktopPlugin, running Electron locally with kestack-desktop dev, or packaging, signing, and notarizing a release with kestack-desktop package.
---

# desktop-platform (`@kestack/desktop-platform`)

`@kestack/desktop-platform` turns any deployed `@kestack/web-platform` web app into
a native Electron desktop app for macOS, Windows, and Linux with **zero native
project files checked into git**.

The Electron window loads your app's **live HTTPS site** (not a bundled static
copy):

- **Same origin, cookies, and service worker** as the browser PWA — web deploys
  arrive automatically and offline mode works after the first online launch
  (launch #1 offline shows a built-in offline screen).
- **Strict security boundary**: the renderer runs with `contextIsolation: true`,
  `sandbox: true`, and `nodeIntegration: false`. Only `window.kestackShell` is
  exposed by the preload script; IPC calls are rejected unless they come from
  the top-level frame on the site's exact origin; external links open in the
  system browser; permissions are restricted to an explicit allowlist on the
  site's origin.
- **Automatic plugin discovery**: any direct or transitive dependency whose
  `package.json` declares `"kestack": { "plugin": { "desktop": "./desktop" } }`
  is bundled into Electron's main process automatically.

## End-to-end: turn a web-platform app into a desktop app

### 1. Describe the app once in `app.config.ts`

```ts
// app.config.ts
import { defineDesktop } from '@kestack/desktop-platform/config';
import { defineApp } from '@kestack/web-platform/config';

export default defineApp({
  id: 'app.example.notes', // app bundle id, userData folder name, single-instance lock, and OAuth scheme
  name: 'Notes',
  url: 'https://notes.example.app',
  desktop: defineDesktop({
    build: 1, // packaged as 1.0.<build>
    icon: 'public/icon.icns', // optional; resolved relative to the app root for packaging
    updateUrl: 'https://notes.example.app/download', // optional page AppUpdate.openStore opens
    width: 1200,
    height: 820,
    minWidth: 360,
    minHeight: 480,
    category: 'public.app-category.productivity', // macOS LSApplicationCategoryType
    // Optional permission allowlist for the app's own origin.
    // Defaults to: notifications, geolocation, clipboard-read,
    // clipboard-sanitized-write, media, fullscreen, pointerLock.
    permissions: [
      'notifications',
      'clipboard-read',
      'clipboard-sanitized-write',
    ],
  }),
});
```

### 2. Install the desktop shell

```sh
pnpm add -D @kestack/desktop-platform electron vite
```

(If Electron says its binary is missing after install, run
`pnpm rebuild electron` once.)

### 3. Wire updates and shell sign-in in the web app

```tsx
// src/client/app.tsx
import { Layer } from 'effect';
import { Accounts } from '@kestack/plugin-accounts';
import { Share } from '@kestack/plugin-share';

const layer = Layer.mergeAll(Api.layer, Share.layer).pipe(
  Layer.provideMerge(Accounts.layer({ url: import.meta.env.VITE_AUTH_URL })),
);
```

```tsx
import { AppUpdate } from '@kestack/plugin-app-update';
import { WebUpdate } from '@kestack/plugin-web-update';

// the app asks the store, then the website, in the order it chooses
const updates = Layer.mergeAll(WebUpdate.layer, AppUpdate.layer);
```

If the app signs in through the Auth Worker, list it in the Worker's `apps` as
an `App.Native` whose `scheme` is the app's `id` (e.g. `app.example.notes`), so the system browser can hand the
sign-in callback back to the desktop app on `app.example.notes://signed-in`.

### 4. Ignore generated build outputs in `.gitignore`

```gitignore
.shell/
```

### 5. Run locally and package for distribution

```sh
# Run locally against your dev server (must be HTTPS, e.g. via Portless)
pnpm kestack-desktop dev --url https://notes.example.computer

# Bundle main.mjs + preload.cjs into .shell/desktop without launching
pnpm kestack-desktop build

# Package an installable app into .shell/desktop-app
pnpm kestack-desktop package
```

Every command loads `--url`, else `SHELL_URL`, else `shell.url` from
`app.config.ts`.

## Production packaging, signing, and notarization

`kestack-desktop package` wraps `@electron/packager` and supports targeting
specific platforms, icons, macOS signing, and Apple notarization:

```sh
# Target a specific OS / CPU architecture
pnpm kestack-desktop package --platform darwin --arch arm64
pnpm kestack-desktop package --platform darwin --arch universal
pnpm kestack-desktop package --platform win32 --arch x64

# Sign on macOS (uses default Developer ID, or APPLE_IDENTITY if set)
APPLE_IDENTITY="Developer ID Application: Your Name (TEAMID)" \
  pnpm kestack-desktop package --sign

# Sign + notarize on macOS
APPLE_IDENTITY="Developer ID Application: Your Name (TEAMID)" \
APPLE_ID="you@example.com" \
APPLE_APP_SPECIFIC_PASSWORD="xxxx-xxxx-xxxx-xxxx" \
APPLE_TEAM_ID="TEAMID1234" \
  pnpm kestack-desktop package --sign
```

When a desktop plugin changes:

1. Raise the plugin's version: its minor for a new method, its major when it
   breaks. Raise `desktop.build` in `app.config.ts` and publish the new
   packaged build at `updateUrl`.
2. Deploy the web app. Installed apps built with older plugins say they need
   a newer app instead of downloading it.

## How a plugin call reaches Electron's main process

```text
Page code ─► yield* (yield* Share).support
               └─► plugin('Share', { web }) in @kestack/web-platform/plugins
                     └─► detects window.kestackShell & 'Share' in plugins
                           └─► Proxy ─► ipcRenderer.invoke
                                         └─► ipcMain.handle (origin + mainFrame check)
                                               └─► plugin's src/desktop handler
```

- If a plugin has no desktop half, or its desktop half restricts `os` (e.g.
  `{ os: ['macos'] }` running on Linux), `window.kestackShell.plugins` omits it
  and the page automatically falls back to the plugin's web version.
- Thrown errors carrying `.code` keep both `code` and `message` across IPC as
  `DesktopPluginError`.

## Writing a plugin's desktop half

1. Export the desktop entry from your plugin package (`src/desktop/index.ts`)
   using `desktopPlugin`:

```ts
import { ShareMenu } from 'electron';
import { desktopPlugin } from '@kestack/desktop-platform';
import { PLUGIN_NAME, type SharePlugin } from '../contract/index.ts';

export default desktopPlugin<SharePlugin>(
  PLUGIN_NAME,
  ({ shell, dataDir, emit, onOpenUrl, onQuit, focus }) => {
    const stopQuit = onQuit(() => {
      // Clean up child windows, timers, or handles before Electron exits
    });
    return {
      canShare: () => Promise.resolve({ value: true }),
      share: (options) =>
        new Promise((resolve) => {
          new ShareMenu({ texts: [options.text ?? ''] }).popup({
            callback: () => resolve({}),
          });
        }),
    };
  },
  { os: ['macos'] }, // omit to run on macOS, Windows, and Linux
);
```

2. Declare the door in the plugin's `package.json`:

```json
{
  "kestack": {
    "plugin": {
      "desktop": "./desktop"
    }
  },
  "exports": {
    "./desktop": {
      "@kestack/source": "./src/desktop/index.ts",
      "types": "./dist/desktop/index.d.ts",
      "default": "./dist/desktop/index.js"
    }
  }
}
```

3. Keep any OS-specific native addon imports inside `make(...)`, never at module
   top-level, so they never load on unsupported OSes.
4. For an app-only desktop capability (like a tray widget or floating window),
   create a private `workspace:*` package under `<app>/plugins/<name>` with the
   same `kestack.plugin.desktop` manifest and add it to the app's `dependencies`.
