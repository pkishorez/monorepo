# @kestack/ui-toolkit

## 0.0.9

### Patch Changes

- [#181](https://github.com/pkishorez/monorepo/pull/181) [`b81f440`](https://github.com/pkishorez/monorepo/commit/b81f4401055ae86e1bb510abfbca594f87669c36) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Local development signs in without Google. `authWorker({ google: fakeGoogle() })`, from the new `@kestack/auth-toolkit/worker/fake-google` door, opens a page to pick anyone at `kestack.test` where Google's would be, and `/api/auth/fake/sign-in?as=ada&return_to=<url>` signs in with no clicks. The Connect UI and the Account menu now leave for Google at once, without the Login Screen. A browser's `signIn` fails `SignInCancelled` when the person comes back with the Back button, so the page no longer waits forever.

- [`13e157d`](https://github.com/pkishorez/monorepo/commit/13e157df48dc6ea3da39fdaf4dd0bdf4ac447fdb) Thanks [@pkishorez](https://github.com/pkishorez)! - **Breaking:** `@kestack/web-platform/config` gives `defineApp`, which an app's `app.config.ts` default-exports: its id, name and url, and its `mobile` and `desktop` parts. It replaces `defineShell` from `shell/config`, and `ShellUpdate` takes the app as `app`.

  `updates` gives `Updates`, one service for an app's updates on every platform: the version it runs with its files and sizes, `check`, `switchToNew`, and a `status` stream with download progress. `webUpdates` is its Layer on the web, over the service worker.

  `app()` writes `/__manifest.json` for an app with an `app.config.ts`: its id, version, build time, every file with its sha256 and size, and each native part's `needsBuild`. `AppManifest` in `updates` is its schema. `Version` gains `builtAt` and `downloadedAt`, and `AppConfig`'s `mobile` and `desktop` are typed `NativeBuilds`.

  `ui/components/progress` gives `Progress`: a thin bar that fills as work goes on, read out as a progress bar, keeping the same room at every value. Its fill slides to each new value by `transform`, and steps under reduced motion.

  **Breaking:** `Pwa` tells of a new version only when the app asks. `prompts.update` gains `off`, its new default; pass `prompt` to keep the toast, or `reload`.

  Tabs have two looks, `pill` and `highlight`. The `line` look is gone: a `TabsList` with `variant="line"` no longer type-checks; use the default `pill`, or `highlight` for the one row on a screen that should stand out.

  A tab's mark now slides in 150ms on `ease-out`, not 200ms on `ease-in-out`, so it answers a press at once. With reduced motion it still jumps.

  Only a finger or a pen scrubs a row of tabs. A mouse press no longer moves the mark; a click selects the tab, and the mark slides there once.

  `platform()` answers one tagged union of where the page runs: `IosApp`, `AndroidApp`, `DesktopApp` with its `os`, an installed `Pwa` or a `Browser` tab, each with its `device`. `Shell`, `Os`, `Unavailable` and `unavailable` are gone; match the union with Effect's `Match.valueTags`.

  `ContextMenu` takes `align`: `end` lines its menu up with the end of the "⋯" that opens it, so a "⋯" at the end of a row opens its menu toward the room on its left. `start` stays the default.

  Updates fit a website to the native app it runs in. `/__manifest.json` names the version of each native plugin the website uses, under `plugins`, in place of `mobile` and `desktop`. A new door, `@kestack/web-platform/app-update`, declares `AppUpdate` (the app's `info`, `check` against its store, `openStore`) and `pluginsFit`. Given `AppUpdate`, `Updates.check` asks the store first and answers `StoreUpdate`, then downloads a newer website only when the app's plugins fit it, else answers `NeedsNewerApp`; `status` shows both. `pluginPackages` reports each plugin's `version`, and `nativePluginVersions` lists them. `minBuild`, `NativeNeeds`, `ShellUpdate`, `installedBuild` and `shellBehind` are gone.

  `nativePlugin(name)` gives the shell's own half of a plugin, or none; it replaces `plugin()` and `hasNativeVersion`. `AppUpdate` is a union, `Available` with its methods or `Unavailable` with a `reason`. `Updates` no longer asks the store: an app asks `AppUpdate` and `Updates` in its own order, and compares `servedManifest`'s plugins with `pluginsFit`. `Checked` and `UpdateStatus` drop `StoreUpdate` and `NeedsNewerApp`.

  `ui/foundations` exports `useLarge`: whether the screen is `md` or wider, where a Stack shows a panel beside its list, following it as it changes.

  `ui/components/resizable` exports `useDefaultLayout`, so a Resizable remembers its layout between loads.

  `SwipeRow` takes `returns`: after its action the row springs back to rest instead of sliding out and closing its gap, for what is not a delete, such as marking it.

  The `updates` and `app-update` doors are gone: `WebUpdate` is in `@kestack/plugin-web-update`, and `AppUpdate` in `@kestack/plugin-app-update`. A new door, `manifest`, gives `AppManifest`, `MANIFEST_PATH` and `ManifestFile`; the manifest names its `entry`, the page that opens every path. `app/website` gives `copyWebsite`, which copies the built website into a native app. `Pwa` registers no service worker in a native app.

  `Progress` fills on a Motion spring with no bounce in place of a 300ms CSS transition: a value that arrives mid-slide turns the fill without stopping, so quick steps, such as files downloading one after another, read as one smooth fill.

  **Breaking:** `ui/components/tray` is gone, with `Tray`, `TrayScroll` and `TrayDrawer`. DevTools, its one user, now draws its own Overlay. A Stack takes Escape while any Dialog is open, with no exception for a drawer in a Tray.

  With a mouse, choosing a tab switches its panel at once; the panels slide, and swipe, only under a finger.

  On iPhone, a swipe between tabs no longer stops halfway: the panels swipe in a zone with a box of its own, so iOS lets the swipe hold back its own scrolling.

  The DevTools pipe of `vite dev` takes only a page of its own site, and dials DevTools as this server, so a page on a tunnel reaches DevTools with no `--origin`.

  `ui/blocks/trail` gives `Trail` and `TrailBack`: screens opened one from another. On a phone it is a Stack. From `md` the newest is the largest, and each one before it lies behind it a step smaller, the far ones as strips with their names. The cursor resting on one slides the later ones aside, a right-click on one closes them, and new content fades in. `align="center"` keeps them all around the centre.

  `Header` and `SidebarHeader` keep 8px above their row, 16px from `md`, or the notch where that is taller, so their buttons no longer sit against the top of the window. Where there is no notch both are 60px tall, 68px from `md`. A `Launcher` that fills the screen keeps the same room.

- Updated dependencies [[`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1), [`b81f440`](https://github.com/pkishorez/monorepo/commit/b81f4401055ae86e1bb510abfbca594f87669c36), [`4e2ed18`](https://github.com/pkishorez/monorepo/commit/4e2ed18c7449581a24fc73e24a6de72b111c9f92), [`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1), [`e942cb8`](https://github.com/pkishorez/monorepo/commit/e942cb826948e84c71efc2956154078c6863da8e), [`2a3dde1`](https://github.com/pkishorez/monorepo/commit/2a3dde147ca98d0ffac2954229a4355a079aab10)]:
  - @kestack/auth-toolkit@0.0.9
  - @kestack/kabuki@0.0.8
  - @kestack/std-toolkit@0.0.9
  - @kestack/use-gesture@0.0.5

## 0.0.8

### Patch Changes

- [#176](https://github.com/pkishorez/monorepo/pull/176) [`5a496ed`](https://github.com/pkishorez/monorepo/commit/5a496edcace3a30d21c427fb9418f5d67eaac8e5) Thanks [@kishorenuma](https://github.com/kishorenuma)! - **Patch**

  - Its tests are no longer in the package, only the source beside `dist`.
  - The `@tailwindcss/vite` and `@vitejs/plugin-react` peers take any release from 4.3.3 and 6.1.2 on, not only those.

- Updated dependencies [[`35411c5`](https://github.com/pkishorez/monorepo/commit/35411c52b2e348acf913e607740e6c5e9f265760), [`35411c5`](https://github.com/pkishorez/monorepo/commit/35411c52b2e348acf913e607740e6c5e9f265760), [`3abe2ee`](https://github.com/pkishorez/monorepo/commit/3abe2ee7ffb5c31eadef47475eb1f6be20ef4ea4), [`35411c5`](https://github.com/pkishorez/monorepo/commit/35411c52b2e348acf913e607740e6c5e9f265760)]:
  - @kestack/auth-toolkit@0.0.8
  - @kestack/kabuki@0.0.7
  - @kestack/std-toolkit@0.0.8
  - @kestack/use-gesture@0.0.4

## 0.0.7

### Patch Changes

- [#130](https://github.com/pkishorez/monorepo/pull/130) [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1) Thanks [@pkishorez](https://github.com/pkishorez)! - A new UI, made for a thumb and for a mouse, replaces the old one. One web app now also runs in iOS, Android and desktop shells, and every page opens at once from the App Shell.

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

- Updated dependencies [[`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1)]:
  - @kestack/auth-toolkit@0.0.7
  - @kestack/kabuki@0.0.6
  - @kestack/std-toolkit@0.0.7
  - @kestack/use-gesture@0.0.3

## 0.0.6

### Patch Changes

- [#105](https://github.com/pkishorez/monorepo/pull/105) [`b9743d7`](https://github.com/pkishorez/monorepo/commit/b9743d7e3b0940f20c83c1e97f335ff4c61c7a79) Thanks [@kishorenuma](https://github.com/kishorenuma)! - **New:** the Devtools Dock takes `onPhones`. Set it to `false` to hide the corner button and keep devtools closed on phones.

- [#104](https://github.com/pkishorez/monorepo/pull/104) [`0346a01`](https://github.com/pkishorez/monorepo/commit/0346a012e50c4c35fabfc9b7a831f91f1469650a) Thanks [@kishorenuma](https://github.com/kishorenuma)! - The Sidebar now opens or closes when a swipe carries it 30% of its width, not half, so a relaxed drag works on a phone.

- [#106](https://github.com/pkishorez/monorepo/pull/106) [`58b7d35`](https://github.com/pkishorez/monorepo/commit/58b7d354746d54cbea5dcd123ed3f7e7b8cbe321) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Faster viewers.

  - `MarkdownViewer` redraws only when its text or look changes, and no longer rebuilds and re-highlights its code blocks on every draw.
  - `SourceViewer` shows plain source at its final height until highlighting is done, highlights one source per task, and caches the last few hundred results.

- [`3944cfc`](https://github.com/pkishorez/monorepo/commit/3944cfc821de6202a60dda1b8c9ed40e18ab7de0) Thanks [@pkishorez](https://github.com/pkishorez)! - Markdown and code draw faster. **Breaking** for custom Shiki styles: `--shiki-dark` is gone.

  **New**

  - `MarkdownViewer` parses and draws one top-level block at a time. Streamed text re-parses only the last block.
  - `MarkdownViewer` takes `block` (wrap each block) and `from` (skip earlier blocks), for drawing long text in parts. `blocksOf` is exported.
  - `SourceViewer` uses Shiki's JavaScript regex engine, so the ~230 KB WebAssembly file is no longer downloaded.
  - One highlight pass covers both themes: colours are CSS variables, with light and dark values in `shiki.css`. Highlighting is 2 to 6 times faster.

- [#112](https://github.com/pkishorez/monorepo/pull/112) [`db868c4`](https://github.com/pkishorez/monorepo/commit/db868c49075e09bf97c3e35bee7a335d5eb359fb) Thanks [@kishorenuma](https://github.com/kishorenuma)! - The App Shell's sidebar opens and closes smoothly beside a long page, because moving it no longer restyles the whole page. **Breaking** for custom CSS: the shell's open state is `data-sidebar`, not `data-state`. The theme registers the sidebar's values as not inherited in `ui/theme/css/frame.css`, included by `global.css`.
- Updated dependencies [[`85d0632`](https://github.com/pkishorez/monorepo/commit/85d063272beee88e041d0fb0734af2e0a0ceeb68), [`30b99d1`](https://github.com/pkishorez/monorepo/commit/30b99d1a28c00bb614a0a5180d05cb4355720eed), [`daadcde`](https://github.com/pkishorez/monorepo/commit/daadcdebc5f79a7a8b92b4edbb31a6083ff3414a), [`3e336a0`](https://github.com/pkishorez/monorepo/commit/3e336a09571e36f3934f47935f5864690b959497)]:
  - @kestack/kabuki@0.0.5
  - @kestack/auth-toolkit@0.0.6
  - laymos@0.0.17
  - @kestack/use-gesture@0.0.2
  - @kestack/use-keys@0.0.2

## 0.0.5

### Patch Changes

- [#99](https://github.com/pkishorez/monorepo/pull/99) [`ff91379`](https://github.com/pkishorez/monorepo/commit/ff91379bba26c81bad7e4fb0325af31bfe9f9b5f) Thanks [@kishorenuma](https://github.com/kishorenuma)! - The Account Switcher's menu dims the screen behind it. `DropdownMenuContent` with `backdrop` dims instead of blurring.

- [#99](https://github.com/pkishorez/monorepo/pull/99) [`ff91379`](https://github.com/pkishorez/monorepo/commit/ff91379bba26c81bad7e4fb0325af31bfe9f9b5f) Thanks [@kishorenuma](https://github.com/kishorenuma)! - The App Shell floats as a window only when given `floating`; otherwise it fills the screen. The sidebar's resize handle sits on the dividing line, and the header shows its bottom edge only once the page scrolls.

- [#99](https://github.com/pkishorez/monorepo/pull/99) [`8b4ff10`](https://github.com/pkishorez/monorepo/commit/8b4ff102bf78eb9bf94125e59b9657baafe0f19e) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Every value Connect's RPC sends is an ESchema, so a newer side reads an older one.

  - `@kestack/std-toolkit`: an ESchema reads and migrates any known version, and fails a newer one with `OutdatedVersion`. New `eschemaOf`, and `OnOutdated` in `./replica`.
  - `@kestack/connect`: breaking: wire types are ESchemas; use `X.schema` for an Effect Schema. Calls fail with `VersionGap` when the two sides' versions don't match.
  - `@kestack/web-platform`: new `updateToNewest` in `./pwa`.
  - Code reloads to its newest build when it reads something newer, and says when a Connection is too old.

- [#99](https://github.com/pkishorez/monorepo/pull/99) [`68843e3`](https://github.com/pkishorez/monorepo/commit/68843e3f088acd0c41e6a908db5cb62a0f12b5ca) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Renames: a Machine is now a Connection, an App Group a Plugin, and a socket's status its Link.

  - Breaking: every `Machine*` name is `Connection*`, and `machineId` is `connectionId`.
  - Breaking: socket `connection` status is `link` (`linking`, `linked`, `relinking`).
  - Breaking: `AppGroup`, `codeGroup` and `groups` are `Plugin`, `codePlugin` and `plugins`.
  - Breaking: every Connection signs in and registers again.
  - Code's routes are `/c/:connectionId/…`, and its saved Connection list starts empty.

- [#99](https://github.com/pkishorez/monorepo/pull/99) [`0bed3f8`](https://github.com/pkishorez/monorepo/commit/0bed3f83e9701bcb850c94f4d7864445a5f9108d) Thanks [@kishorenuma](https://github.com/kishorenuma)! - The Devtools Dock hides its devtools when closed instead of unmounting them, so their state stays. Kabuki Devtools cards show their key on a short readable line, and the fold button is larger and easier to hit.

- [#99](https://github.com/pkishorez/monorepo/pull/99) [`609ac1f`](https://github.com/pkishorez/monorepo/commit/609ac1f51a43f7890ba749fba58d4cc84b9048d5) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Under `vite dev`, `app()` forwards Kabuki Sessions at `/__devtools/kabuki/connect` on the site's own origin to DevTools, and nothing else of DevTools. `app({ devtools })` sets the server, or `false` for none.

- [`e366e57`](https://github.com/pkishorez/monorepo/commit/e366e57baa3c6ed2dfce5eb9804c94961f0506ed) Thanks [@pkishorez](https://github.com/pkishorez)! - Every touch Drawer, not only a tall one, now sits above the on-screen keyboard in the part of the page left visible, and with a field in it focused takes all of that but the status bar, so on iOS nothing in it is hidden under the keyboard.

  While the keyboard is up, a Drawer keeps no room at its foot for the home indicator the keyboard covers, so it sits right on the keyboard; `--visible-safe-bottom` gives that room to what is inside it.

- [#99](https://github.com/pkishorez/monorepo/pull/99) [`ff91379`](https://github.com/pkishorez/monorepo/commit/ff91379bba26c81bad7e4fb0325af31bfe9f9b5f) Thanks [@kishorenuma](https://github.com/kishorenuma)! - The theme gains `running`, `added`, `changed` and `removed` colours.

- [#99](https://github.com/pkishorez/monorepo/pull/99) [`c012561`](https://github.com/pkishorez/monorepo/commit/c012561d0faa31aa672ae341876db80bd0471deb) Thanks [@kishorenuma](https://github.com/kishorenuma)! - The Kabuki Inspector moved into DevTools, rebuilt on a canvas over a Timeline, with Time Travel and Fork.

  Breaking: `KabukiDevtools` and `Inspector` are gone from web-platform, and `story` is no longer played. `recipes/devtools` keeps `DevtoolsDock`.

- [#99](https://github.com/pkishorez/monorepo/pull/99) [`ff91379`](https://github.com/pkishorez/monorepo/commit/ff91379bba26c81bad7e4fb0325af31bfe9f9b5f) Thanks [@kishorenuma](https://github.com/kishorenuma)! - `MarkdownViewer` draws every code block as a block, never an inline chip. Long lines scroll sideways inside it.

- [`e04aec7`](https://github.com/pkishorez/monorepo/commit/e04aec74589ad7786dd13b070ac209af73e36c40) Thanks [@pkishorez](https://github.com/pkishorez)! - A Drawer opened inside another keeps its backdrop clear, so a tap outside still closes it but the page is dimmed once, by the Drawer under it, rather than twice to near black.

- [#93](https://github.com/pkishorez/monorepo/pull/93) [`01659ef`](https://github.com/pkishorez/monorepo/commit/01659ef9beddda274646bed98e0a3879fe61bd3c) Thanks [@kishorenuma](https://github.com/kishorenuma)! - A touch Drawer holding a field stops animating on its own once it has risen, so on iOS it no longer jitters against the keyboard: the keyboard and the page's scroll move and size it at once, and only a swipe or closing animates it.

- [#99](https://github.com/pkishorez/monorepo/pull/99) [`0bed3f8`](https://github.com/pkishorez/monorepo/commit/0bed3f83e9701bcb850c94f4d7864445a5f9108d) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Breaking: `@kestack/web-platform/ui/components/lucide` and `/motion` are gone. Import from `lucide-react` and `motion/react`.

  code's first load is about 570 KB gzipped, down from about 1 MB. Pages load on their own, and `pnpm size` fails past the budget.

- [#99](https://github.com/pkishorez/monorepo/pull/99) [`ad39df1`](https://github.com/pkishorez/monorepo/commit/ad39df120da50c3eaf168f09d3f5b8dd560f9614) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Drawers and Top Dialogs stay above the iOS 26 on-screen keyboard. A focused field scrolls into view inside its layer, not by scrolling the page.

  New: `useVisibleViewport`, `visibleOf`, `useKeyboardOver`, `overBox`, and `SWIPE_DISMISS` for sheets that dismiss like the Drawer.

- Updated dependencies [[`278b105`](https://github.com/pkishorez/monorepo/commit/278b1054fcc9b53036a7df5b44fe90c21dbde480), [`7bcb8db`](https://github.com/pkishorez/monorepo/commit/7bcb8dbdc934779cae6a86fad96a367c9923e747), [`7bcb8db`](https://github.com/pkishorez/monorepo/commit/7bcb8dbdc934779cae6a86fad96a367c9923e747), [`110f14f`](https://github.com/pkishorez/monorepo/commit/110f14f798dde8057ee65e101325128102968291), [`ff91379`](https://github.com/pkishorez/monorepo/commit/ff91379bba26c81bad7e4fb0325af31bfe9f9b5f), [`cacaf15`](https://github.com/pkishorez/monorepo/commit/cacaf15813485ad3ba06e7c656525c63ac4972ba), [`139011f`](https://github.com/pkishorez/monorepo/commit/139011fe37d4cb1960fb30091f42308cf56e0dd2), [`0bed3f8`](https://github.com/pkishorez/monorepo/commit/0bed3f83e9701bcb850c94f4d7864445a5f9108d)]:
  - @kestack/auth-toolkit@0.0.5
  - @kestack/kabuki@0.0.4
  - laymos@0.0.16
  - @kestack/use-gesture@0.0.2
  - @kestack/use-keys@0.0.2

## 0.0.4

### Patch Changes

- [#91](https://github.com/pkishorez/monorepo/pull/91) [`2642a80`](https://github.com/pkishorez/monorepo/commit/2642a80efb0ca75b2f2698f739914525de95f98e) Thanks [@kishorenuma](https://github.com/kishorenuma)! - `pnpm dev` signs in with auth-toolkit's Fake everywhere, through the `kestack-fake-auth` export condition, and serves every backend on the site's own origin at `/rpc-<name>`, so one tunnel reaches the whole app; `pnpm dev:real` keeps the Auth Worker. A Fake Account's email must be at `kestack.test`, and `fakeGuard` makes the User from it again. The Web Platform fails any build that carries the Fake, and its `backend` gives a Worker's build the same switch.

- [#91](https://github.com/pkishorez/monorepo/pull/91) [`4482206`](https://github.com/pkishorez/monorepo/commit/4482206b19b068ddff9e11d359f04dbf3ba9882b) Thanks [@kishorenuma](https://github.com/kishorenuma)! - A touch Drawer swipes down by its own Gesture Zone, so a zone inside it keeps its own Swipes, and an owner that cancels the close springs it back. A touch screen is touch until keys are used outside a field, and touch again on the next touch. A Swipe Row closes its gap as it leaves, and says `data-swiping` while a finger moves it. A toast rises and fades in, and fades out quicker.

- [#91](https://github.com/pkishorez/monorepo/pull/91) [`31904d6`](https://github.com/pkishorez/monorepo/commit/31904d63b4510647e678fd7a490a2923f6f43453) Thanks [@kishorenuma](https://github.com/kishorenuma)! - A Drawer or Top Dialog opened over another layer draws its backdrop too, so everything under it dims.

- [#91](https://github.com/pkishorez/monorepo/pull/91) [`0ddc5c0`](https://github.com/pkishorez/monorepo/commit/0ddc5c05e096b445591de1d03a443b88085b8063) Thanks [@kishorenuma](https://github.com/kishorenuma)! - `AccountSwitcherList` draws the Account menu as a list for a sheet such as a Drawer, and a bottom Drawer is the page's background, with rounder corners and a soft shadow, instead of a grey sheet.

- [`27c2da4`](https://github.com/pkishorez/monorepo/commit/27c2da45f3ac9e06f92ae89e93c16ae4a6343929) Thanks [@pkishorez](https://github.com/pkishorez)! - Touch: the page never zooms, as an app does not: no pinch, no double tap, and no zoom into a field it focuses, iOS's included. The Drawer's and Top Dialog's lists have taller rows and more room around them, and a `tall` Drawer stands at three quarters of the screen whatever it holds.
- Updated dependencies [[`2642a80`](https://github.com/pkishorez/monorepo/commit/2642a80efb0ca75b2f2698f739914525de95f98e)]:
  - @kestack/auth-toolkit@0.0.4
  - laymos@0.0.15
  - @kestack/kabuki@0.0.3
  - @kestack/use-gesture@0.0.2
  - @kestack/use-keys@0.0.2

## 0.0.3

### Patch Changes

- [#88](https://github.com/pkishorez/monorepo/pull/88) [`71c93f3`](https://github.com/pkishorez/monorepo/commit/71c93f3e7d8c13bb4845fefc70cfb28c58d1d6e1) Thanks [@kishorenuma](https://github.com/kishorenuma)! - The Web Platform is for apps on Kabuki Start, in four modules: `ui`, `pwa`, `recipes` and `app`.

  - Breaking: every import path changes, and the TanStack Start parts are gone.
  - `app`: `app({ name, platform, app })` is every Vite plugin, `document({ theme })` the Document, and `app/alchemy` gives `Site` and `State`.
  - `pwa()` needs only a name. Offline, each page follows its Render Mode, and a page marked `private` or `no-store` is never saved.
  - Touch: `Drawer`, `TopDialog`, `SwipeRow` either way, pull to refresh, no focus ring on touch, and `AppShell`'s `sidebarMode`.
  - Keyboard: `recipes/keyboard` with `KeysStatusBar` and `KeysHelp`; `recipes/account-switcher`; `recipes/devtools`.
  - Inside, the PWA engine is three sides (`vite`, `worker`, `page`) on one `contract`, and the UI kit's helpers sit in `kit` under the `#kit/*` alias; no public subpath changes.

- Updated dependencies [[`71c93f3`](https://github.com/pkishorez/monorepo/commit/71c93f3e7d8c13bb4845fefc70cfb28c58d1d6e1), [`71c93f3`](https://github.com/pkishorez/monorepo/commit/71c93f3e7d8c13bb4845fefc70cfb28c58d1d6e1), [`71c93f3`](https://github.com/pkishorez/monorepo/commit/71c93f3e7d8c13bb4845fefc70cfb28c58d1d6e1), [`71c93f3`](https://github.com/pkishorez/monorepo/commit/71c93f3e7d8c13bb4845fefc70cfb28c58d1d6e1), [`71c93f3`](https://github.com/pkishorez/monorepo/commit/71c93f3e7d8c13bb4845fefc70cfb28c58d1d6e1)]:
  - @kestack/auth-toolkit@0.0.3
  - @kestack/kabuki@0.0.3
  - laymos@0.0.14
  - @kestack/use-gesture@0.0.2
  - @kestack/use-keys@0.0.2

## 0.0.2

### Patch Changes

- [#66](https://github.com/pkishorez/monorepo/pull/66) [`a87e8b7`](https://github.com/pkishorez/monorepo/commit/a87e8b73cf0b6ede5894806cccc374fab4fa9497) Thanks [@pkishorez](https://github.com/pkishorez)! - `DevtoolsDock` takes `scrolls: 'window'` for a site whose page scrolls the window: the page stays in the document's flow, keeping its sticky headers and scroll restoration, and the bottom bar or side panel is fixed over it, with the body padded by its size.

- [`250b3db`](https://github.com/pkishorez/monorepo/commit/250b3db5c5b55b375e4649e632b642089f00c587) Thanks [@pkishorez](https://github.com/pkishorez)! - New `recipes/devtools-dock`: `DevtoolsDock` wraps a page with devtools opened from a fixed corner button or Ctrl+/, laid out full screen, as a resizable bar or side panel, or as a floating window, kept across reloads. A click on the Layout button steps to the next Layout, a right click picks one; phones get only full screen and the bar. The Kabuki Timeline keeps clear of the button, the Sheet is a panel over the Map, and the History's Window is a Base UI select with presets from 1 to 500.

- [#66](https://github.com/pkishorez/monorepo/pull/66) [`cb8daac`](https://github.com/pkishorez/monorepo/commit/cb8daaca0574b1c80bea06da0435ff4cfbe114d1) Thanks [@pkishorez](https://github.com/pkishorez)! - A Child is written as a Worker is: `children: { rows: { actor: Row, each: ({ model }) => model.ids, input: (_, id) => …, props: ({ model }, id) => … } }`. `invoke` and `Actor.many` are gone: a Child is always there, there `while` a test holds, or one per key `each` names, and its `input` and `props` take the parent's data and its key. A `while` Child is new, and comes back as a fresh Instance; a parent's View types it as a Handle or `undefined`. An outlet's `children` now carries everything, so `invoke: outlet.invoke` is dropped and the outlet is spread beside the Actor's own Children.

- [`f2462af`](https://github.com/pkishorez/monorepo/commit/f2462af9b7e78e8a817111cd07a6193a90984560) Thanks [@pkishorez](https://github.com/pkishorez)! - A History can keep a Window: `History.make(actor, { window: 100 })`, `toReact(..., { window: 100 })`, or `history.keep(n)` at any time, even while the app runs. Entries older than the Window Compact into a Restore of the Snapshot right after them; `history.keep(null)` keeps every one again from then on. Saved Histories' ids now rise but may skip, and `history.has(id)` says whether an entry is still there. The Kabuki DevTools Timeline gets a Window field. `toReact` remembers a changed Window in `localStorage` under the app's name, so it outlasts a reload.
- Updated dependencies [[`cb8daac`](https://github.com/pkishorez/monorepo/commit/cb8daaca0574b1c80bea06da0435ff4cfbe114d1), [`78aa972`](https://github.com/pkishorez/monorepo/commit/78aa972696c33baa0f0ad3521bb454c17537ef4c), [`13fa549`](https://github.com/pkishorez/monorepo/commit/13fa54979520c64fa87ac8ae576a5f6bdb4cd4f6), [`bf66a56`](https://github.com/pkishorez/monorepo/commit/bf66a566d0c102e1892766f321c93dad264b3b79), [`f2462af`](https://github.com/pkishorez/monorepo/commit/f2462af9b7e78e8a817111cd07a6193a90984560), [`fd94bc0`](https://github.com/pkishorez/monorepo/commit/fd94bc006a15b5960ea67ade3dfb333b1e7b6fce), [`2ba4537`](https://github.com/pkishorez/monorepo/commit/2ba4537b0ab0f5a22105f62a6c635a6dd64614ef), [`db8d448`](https://github.com/pkishorez/monorepo/commit/db8d448b3f2cef855f704596f2cc5991ced11c14), [`a1037fe`](https://github.com/pkishorez/monorepo/commit/a1037fe03e52badd0eb8d71ac81c87bbf007b5a1), [`ccb8fde`](https://github.com/pkishorez/monorepo/commit/ccb8fde624c92bb445cf422ba2db719a3f0e4965), [`3428d71`](https://github.com/pkishorez/monorepo/commit/3428d71ac531333a1da3ec48d3777cbf6b092636), [`478ff35`](https://github.com/pkishorez/monorepo/commit/478ff35181a31706a333cd1108f3c0030289ef33), [`9eca385`](https://github.com/pkishorez/monorepo/commit/9eca385a8763f5c44acff676345c62d825af9c07), [`7be2c3d`](https://github.com/pkishorez/monorepo/commit/7be2c3dc37fe98789be9c67ec6f36c6b66de67bd)]:
  - @kestack/kabuki@0.0.2
  - @kestack/auth-toolkit@0.0.2
  - @kestack/rpc-toolkit@0.0.2
  - @kestack/std-toolkit@0.0.2
  - laymos@0.0.13
  - @kestack/use-gesture@0.0.1
  - @kestack/use-keys@0.0.1

## 0.0.1

### Patch Changes

- [`971ddea`](https://github.com/pkishorez/monorepo/commit/971ddead3dd5c7b16ce1466d878535047e9406d9) Thanks [@pkishorez](https://github.com/pkishorez)! - First release. The one way to build a kstack app: `createApp` turns one config into a PWA on TanStack Start with its Theme, its APIs on a cloud or a device Backend, several Accounts with one Session each, and the screens before sign-in. `./define` holds what an app writes before `createApp` (`Api.http`, `Api.websocket`, `defineSession`) and loads nothing of the browser. `./server` has `createServer` and `liveObject`, a Durable Object per user for each `websocket` API that serves only the user it was opened for. Underneath are the parts to build screens with: `theme`, `feedback`, `input` (the browser's touch gestures, on `@kestack/use-gesture`), `components`, `form` and `recipes`, including the Kabuki devtools.

  It replaces `@kestack/ui-toolkit` and `@kestack/pwa-toolkit`, which are no longer published; their gestures block is now `./input`. A Gesture ends when its fingers lift, even after the element they landed on has left the page; a touch that finds fewer fingers on the screen than the Gesture under way ends it as Interrupted; and a swipe from a Sidebar's edge always moves the Sidebar and never goes back a page.

- Updated dependencies [[`971ddea`](https://github.com/pkishorez/monorepo/commit/971ddead3dd5c7b16ce1466d878535047e9406d9), [`971ddea`](https://github.com/pkishorez/monorepo/commit/971ddead3dd5c7b16ce1466d878535047e9406d9), [`971ddea`](https://github.com/pkishorez/monorepo/commit/971ddead3dd5c7b16ce1466d878535047e9406d9), [`971ddea`](https://github.com/pkishorez/monorepo/commit/971ddead3dd5c7b16ce1466d878535047e9406d9), [`971ddea`](https://github.com/pkishorez/monorepo/commit/971ddead3dd5c7b16ce1466d878535047e9406d9), [`971ddea`](https://github.com/pkishorez/monorepo/commit/971ddead3dd5c7b16ce1466d878535047e9406d9), [`971ddea`](https://github.com/pkishorez/monorepo/commit/971ddead3dd5c7b16ce1466d878535047e9406d9), [`971ddea`](https://github.com/pkishorez/monorepo/commit/971ddead3dd5c7b16ce1466d878535047e9406d9)]:
  - @kestack/auth-toolkit@0.0.1
  - @kestack/kabuki@0.0.1
  - laymos@0.0.12
  - @kestack/rpc-toolkit@0.0.1
  - @kestack/std-toolkit@0.0.1
  - use-effect-ts@0.0.12
  - @kestack/use-gesture@0.0.1
  - @kestack/use-keys@0.0.1
