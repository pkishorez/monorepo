---
'@kestack/web-platform': patch
---

A new UI, made for a thumb and for a mouse, replaces the old one. One web app now also runs in iOS, Android and desktop shells, and every page opens at once from the App Shell.

**Breaking**

Installing

- Install `effect` `^4.1.5`, and `alchemy` and `@alchemy.run/cloudflare` `2.0.0-beta.87`.
- `laymos`, `use-effect-ts` and `@kestack/use-keys` are no longer peers. `@kestack/std-toolkit` is a new optional one.

The UI

- Import `@kestack/web-platform/ui/styles.css` in your app's stylesheet, in place of `ui/theme/*.css`.
- Every component in `ui/components/*` is new. Many keep their old name with a different API, so an old import can still resolve: check each one. Some are renamed, such as `menu` for `dropdown-menu`, `segmented-control` for `toggle-group` and `toast` for `sonner`.
- Get `createTheme` from `theme`. It takes only `defaultTheme`. The theme is `data-ui-theme` on `<html>`, not `.dark`.
- `cn` is in `ui/foundations`. `ui/form` and the rest of `ui/components`' helpers are gone.
- Import the gestures from `@kestack/use-gesture`, in place of `ui/input`. The keyboard and sound helpers are gone.
- `ui/viewers/markdown-viewer` is now `ui/blocks/markdown`. The other viewers are gone.
- `recipes/*` is gone:
  - `account-switcher`, `swipe-row` and `thumb-picker` are now in `ui/blocks`.
  - `devtools` is now `KabukiDevtools` from `@kestack/devtools-kabuki/app`.
  - Build the `frame` from the `sidebar`, `header`, `page` and `tab-bar` blocks.
  - `keyboard`, `local-sign-in` and `touch-layers` have no replacement.
- `GoogleButton` is in `@kestack/auth-toolkit/google-button`.

The app and its PWA

- `app()` is Kabuki's new `start()` with Tailwind, React and the PWA, and takes no `platform`. Spread `document()`'s `{ document, around }` into `Start.app`.
- The Service Worker is `@kestack/kabuki/pwa/worker`. `pwa/vite`, `pwa/worker`, `pwa/splash` and `pwa/rpc/*` are gone, and so is `navigation.networkTimeoutMs`.
- Every page now opens from the App Shell, without the network.
- `app()` and `backend()` no longer fake sign-in in dev, and `KESTACK_AUTH` is ignored. A production build that holds a fake fails.
- `app()` no longer serves backends at `/rpc-<name>`, and no longer lets in Cloudflare tunnel hosts.

**Minor**

- `ui/blocks/stack` opens a screen from a list: a page that slides in and swipes back on a phone, and a page or a panel on a desktop.
- `ui/foundations`: five themes (`light`, `dark`, `paper`, `midnight` and `forest`), text roles, motion, layers, corners by role such as `rounded-card`, and sizes that follow the pointer.
- 30 components, among them `context-menu`, `iframe`, `launcher`, `tray`, `resizable` and `avatar`. The finger that holds a `context-menu` open can slide to an action and lift to run it. A Dialog with a field opens at the top of a phone with `phone="top"`, clear of the keyboard. Tabs swipe with the finger, and `fill` makes them a whole screen. A `launcher` is opened by a button the page places: on a phone it covers the whole screen from the right and a swipe right closes it, and on a desktop it is a panel on the right. On a touch screen, sending from a `Composer` lets go of the field, so the keyboard goes down.
- Blocks, whole interactions in `ui/blocks`: `sidebar`, `header`, `page`, `tab-bar`, `list`, `chat`, `prompt-editor`, `code`, `markdown`, `gallery`, `immersive-view`, `watch`, `theme-picker`, `page-message`, `status-dot`, `stale-banner` and `freshness`.
- `Page` takes `refresh`: pull its content down to ask again, under a header that stays still, then read how it went.
- `theme/script` gives the theme to a page without React. One pick is followed by every tab, every frame and every app on the site.
- `plugins` and `shell` run one web app inside iOS, Android and desktop. `platform()` says where the page runs, `plugin()` picks the native, desktop or web version, and `defineShell` describes the shells once. `ShellUpdate` asks for an update of an app that is too old.
- `pwa({ plugins })` adds worker plugins, and the worker half of every plugin the app depends on starts by itself.
- `prompts` chooses what the PWA asks. `update: 'reload'` moves to a new version without asking.
- `pwaVersion()` gives the build a page runs, and `pwa/fake` puts out a newer one for a Story.
- `app/vite` also gives `devtools(address)` alone, so a page served by plain Vite reaches the DevTools Server and `devtools kabuki --shots` can take its pictures.

- `Site` and `where` take a `testZone`, the domain of every deployed Stage but `prod`, so previews never share production's cookies. `staging` is a deployed Stage.

**Patch**

- A page drawn by an older deploy is no longer kept, so the home page never loads without its styles after a deploy.
- A build that starts while a newer one is downloading no longer deletes the newer one's files.
- The PWA's caches are named `web-platform`. Someone who dismissed the Install Prompt is asked once more.
- Drawers, pages and headers keep clear of the notch, the home indicator and the keyboard, inside another app's frame too.
- A phone no longer flashes focus rings under a finger.
- On the web, a chat's Send works inside an app's frame, which may not submit forms.
- Where the browser shrinks the page for the software keyboard, the header and the foot both stay in sight, and `data-keyboard-open` still says the keyboard is up. Elsewhere `keyboard-room` keeps the room over it on a Page, a Launcher and any whole-screen column, the foot moving up over the keyboard in one step while the header stays still. New: `watchKeyboard`, `setKeyboard`, `useKeyboard`, `keyboardHeight`, `onKeyboard`, the `keyboard-open:` variant and `--keyboard-height`. A Dialog at the top keeps to the room over the keyboard once its height is known.
