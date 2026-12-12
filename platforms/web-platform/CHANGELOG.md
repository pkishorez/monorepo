# @kestack/ui-toolkit

## 0.0.7

### Patch Changes

- [#159](https://github.com/pkishorez/monorepo/pull/159) [`5e4327d`](https://github.com/pkishorez/monorepo/commit/5e4327d23d602474dc689e2200c61ba6d81f1bba) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Each plugin says what it can do where the page runs, as its own tagged union.

  - `platform()` from `@kestack/web-platform/plugins` is now `{ shell, os }`, with `Platform`, `Shell` and `Os` Schemas. `Unavailable` and `unavailable()` give every plugin the same variant for where it cannot work: a reason of its own and the platform.
  - `desktopPlugin(name, make, { os })` runs a desktop version on those operating systems only; elsewhere the shell never makes it. The page's `kestackShell` says the OS.
  - `AuthSession.support` is a `Sheet`, which carries `open`, or `Unavailable` for `Browser` or `AppLacksPlugin`. `open` is no longer on the service, and `AuthSessionError` has no `Unsupported` reason.
  - `BackgroundDownload.support` is `DownloadSupport`: `Background` with `via`, or `WhileOpen` with a `reason`. `DownloadError` has no `Unsupported` reason; a device without storage fails `Failed`.
  - `BackgroundSync.support` is `SyncSupport`, the same two cases.

- [#159](https://github.com/pkishorez/monorepo/pull/159) [`d247923`](https://github.com/pkishorez/monorepo/commit/d24792365389f23988fae1658ea3d719fef87f5c) Thanks [@kishorenuma](https://github.com/kishorenuma)! - In a dark theme, the Sidebar's drawer is a step lighter than the page and the page behind it dims more, so an open drawer reads as in front, as it does in a light theme.

- [#159](https://github.com/pkishorez/monorepo/pull/159) [`232dc20`](https://github.com/pkishorez/monorepo/commit/232dc20f92a0dc91ed51c498f241b68f84526790) Thanks [@kishorenuma](https://github.com/kishorenuma)! - The Sidebar's effects are now `overlay`, `push` and `stage`; `reveal`, `scale` and `door` are gone. Under `push` and `stage` the drawer and all around the page are the page's own background, with no shadow or border, so the screen's edges and the system bars never change color, and the page takes a light wash of its ink as it moves aside; under `stage` it also steps back and turns a little away. Switching effects no longer leaves the last one's motion behind.

- [#159](https://github.com/pkishorez/monorepo/pull/159) [`b4300b5`](https://github.com/pkishorez/monorepo/commit/b4300b5580fecfbb74f34c11d01f75c22dfa14e9) Thanks [@kishorenuma](https://github.com/kishorenuma)! - A Sidebar's header starts below the status bar and the notch, as a Header does, so an app drawn edge to edge on iOS no longer hides it under the clock.

- [#159](https://github.com/pkishorez/monorepo/pull/159) [`9e87206`](https://github.com/pkishorez/monorepo/commit/9e872062be186783f13fcba18800d6e3600814af) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Under `stage`, the page, all the way open, stands inside the safe area, clear of a phone's status bar and home indicator.

- [#159](https://github.com/pkishorez/monorepo/pull/159) [`35b3265`](https://github.com/pkishorez/monorepo/commit/35b32658a6d6cdb8bf9855cc639d9c0d69d47c42) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Tabs: a pressed tab's panels and mark move in 200ms, not 250ms.

- [#159](https://github.com/pkishorez/monorepo/pull/159) [`7f748ad`](https://github.com/pkishorez/monorepo/commit/7f748ad9376365c22ba5146b2a8c4f11aa45bfa4) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Tabs: a finger's swipe between panels is Tabs' own. The panels follow the finger and, when it lets go, slide on to the nearest panel, or the next one on a flick, in 200ms, as a press does, instead of waiting on the browser's slower snap. A finger can scroll the panel coming in up and down straight away, even while it slides. A trackpad still scrolls them as the browser does.

- [#159](https://github.com/pkishorez/monorepo/pull/159) [`7d24537`](https://github.com/pkishorez/monorepo/commit/7d2453794c6156501daca47fa1b794dabb8cea3a) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Tabs: `pill`, now fully round, is the default look; `line` is asked for. A panel takes a touch as soon as it swipes into view, not only once it is selected.

- [#159](https://github.com/pkishorez/monorepo/pull/159) [`5648389`](https://github.com/pkishorez/monorepo/commit/564838942759923eb0d3bce3738b5c578ad43dc5) Thanks [@kishorenuma](https://github.com/kishorenuma)! - A Theme Picker block: a button that opens the themes to pick from, each a row painted in its own background, ink and accent, the one shown ringed. A pick shows at once and shuts the panel. `themes` limits what it offers, and the pick is typed to them.

- [#159](https://github.com/pkishorez/monorepo/pull/159) [`2b60c11`](https://github.com/pkishorez/monorepo/commit/2b60c11e1a5ee00630532f477b1ae0585922616e) Thanks [@kishorenuma](https://github.com/kishorenuma)! - A touch-only phone or tablet no longer draws focus rings, which flashed around what a finger touched when a popup or drawer moved focus; a keyboard or trackpad still brings them. The Theme Picker shows each theme as a small window of the app in it, the one shown ticked, with no ring.

- [#164](https://github.com/pkishorez/monorepo/pull/164) [`e2b164c`](https://github.com/pkishorez/monorepo/commit/e2b164c318b3134a223a396e786bda14bffdefe2) Thanks [@kishorenuma](https://github.com/kishorenuma)! - web-platform no longer builds on `@kestack/use-keys`, which is retired.

  **Breaking**

  - `./recipes/keyboard` is gone: `KeysStatusBar`, `KeysHelp` and `SurfaceScrim`.
  - `BindingKeys` and `recorded` are gone from `./ui-deprecated/input`.
  - `./ui-deprecated/theme/global.css` no longer draws use-keys Surfaces.
  - Drop `@kestack/use-keys` from your dependencies.

- [#159](https://github.com/pkishorez/monorepo/pull/159) [`268ef59`](https://github.com/pkishorez/monorepo/commit/268ef59c3fdaed1a40d73e8f39b05b226392c9ee) Thanks [@kishorenuma](https://github.com/kishorenuma)! - `hasNativeVersion(name)` says whether the shell the page runs in has a native version of a plugin: the desktop shell's plugins, or a Capacitor plugin installed in the iOS or Android app. A plugin uses it to tell "the app lacks the plugin" from "this platform cannot".

- [#159](https://github.com/pkishorez/monorepo/pull/159) [`ca372b0`](https://github.com/pkishorez/monorepo/commit/ca372b0c216e326de8de2e217405bbb81b63875d) Thanks [@kishorenuma](https://github.com/kishorenuma)! - `IFrame` (`ui/components/iframe`) shows another page only once it has loaded, so the browser's white frame never shows, as it does on iOS. While the page loads, the box shows a fallback at its center: kestack's animated mark by default, nothing with `fallback={null}`, or any element. When the page loads, the fallback fades out and the page fades in. `KestackLoading`, the default fallback, is exported for use elsewhere.

- [#159](https://github.com/pkishorez/monorepo/pull/159) [`a7b22ee`](https://github.com/pkishorez/monorepo/commit/a7b22eecf0ce3cc4be2677ff71efb8b75f6606de) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Plugins and shells: one web app that also runs inside an iOS, Android or desktop shell.

  - `@kestack/web-platform/plugins` holds what a plugin package builds on. `platform()` says where the page runs: `web`, `ios`, `android` or `desktop`. `plugin(name, { web })` gives a plugin's Effect service the version of its plugin for there: Capacitor's native plugin on iOS and Android, the desktop shell's main process on desktop, and the web version, loaded only where it runs, everywhere else.
  - `@kestack/web-platform/shell/config` holds `defineShell`, which describes an app's shells once in its `shell.config.ts`: their id, name, live URL, `build` and `minBuild`.
  - `@kestack/web-platform/shell` holds `ShellUpdate`, a line that asks to update an installed app older than the site's `minBuild`, and `installedBuild` and `shellBehind` beneath it.
  - The PWA's worker starts the `worker` half of every plugin the app depends on, which each plugin names in its package.json under `kestack.plugin`. `pwa.plugins` is now only for worker plugins that are not plugins.

- [#162](https://github.com/pkishorez/monorepo/pull/162) [`3ea3c49`](https://github.com/pkishorez/monorepo/commit/3ea3c49293c4259f7f3bc1a5838bae77c1741cf3) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Three new blocks to compose an app's screen from, and example layouts built with them.

  **Minor**

  - `ui/blocks/header`: `Header`, `HeaderTitle` and `HeaderActions`. A screen's 52px header row holds whatever the app puts in it, in order, and shows a hairline once something scrolls under it.
  - `ui/blocks/page`: `Page`, `Dock` and `useShortcut`. `Page` is one screen: the `Header` it is given, the one element that scrolls, and an optional `Dock`. It needs no shell around it.
  - `ui/blocks/tab-bar`: `TabBar`, `TabBarGroup` and `TabBarItem`. Tabs for a phone: a capsule with a pill under the current tab, which a drag carries, and tabs on their own as circles. The bar holds no state. Each tab is a button, or a router's link through `render`.
  - `examples/shells` holds whole layouts built from these blocks and the Sidebar, as Cosmos fixtures: sidebar and header, tabs on a phone and a rail on a desktop, header only, and a sidebar with tabs. They are not exported.

- [#162](https://github.com/pkishorez/monorepo/pull/162) [`eb4b4c2`](https://github.com/pkishorez/monorepo/commit/eb4b4c232008ae8c6b4273750190092872b4a6dc) Thanks [@kishorenuma](https://github.com/kishorenuma)! - The Sidebar block can open five ways on a phone, and can stay a drawer at every width.

  **Minor**

  - `Sidebar` takes `effect`: `overlay` (the default and the old behavior), `push`, `reveal`, `scale` or `door`. Every effect but `overlay` moves the page, which goes in the new `SidebarContent`.
  - `SidebarContent` is the page beside the sidebar. It moves and dims as the drawer opens, shuts the drawer on a tap, and is inert while the drawer is open. From the breakpoint up it is a plain element in the flow.
  - `breakpoint="none"` keeps the sidebar a drawer at every width.
  - Every effect follows the swipe, springs from where it is let go and can be caught mid-flight. Only `transform` and `opacity` change while it moves.

- [#159](https://github.com/pkishorez/monorepo/pull/159) [`79c91a8`](https://github.com/pkishorez/monorepo/commit/79c91a8942933968a8fa7f9599ecd9b41414716c) Thanks [@kishorenuma](https://github.com/kishorenuma)! - The theme has its own subpaths, and every page and frame on a site follows one pick.

  - `@kestack/web-platform/theme` holds `createTheme` for a React app. `@kestack/web-platform/theme/script` holds `themeScript`, the same theme for any page with no React, such as one a Worker writes.
  - The head script now keeps the theme for the page's whole life. It reads the pick from the cookie and follows picks made in other tabs and apps on the site. Inside a frame, it follows the parent page's theme from any origin and passes every change on to its own frames.
  - The pick is always kept in the `kui-theme` cookie, on the site's own domain, which is found automatically. Connect now shares it with the other apps.

  **Breaking**

  - `createTheme` moves from `ui/foundations` to `theme`, and takes only `defaultTheme`. Drop `cookie` and `cookieDomain`.
  - `schemeOf` stays in `ui/foundations`.

- [#159](https://github.com/pkishorez/monorepo/pull/159) [`ec11b6b`](https://github.com/pkishorez/monorepo/commit/ec11b6b796b52cecdb0cad4f59fa215498bace89) Thanks [@kishorenuma](https://github.com/kishorenuma)! - A page's icon follows its theme: a `<link>` with `data-theme-href="/favicon-{theme}.svg"` is pointed at the theme's own file as the page opens and on every switch.

- [#159](https://github.com/pkishorez/monorepo/pull/159) [`df68597`](https://github.com/pkishorez/monorepo/commit/df68597356be71dff36d2da4b429018d577327a4) Thanks [@kishorenuma](https://github.com/kishorenuma)! - The service worker takes plugins: packages that add their own worker listeners beside the PWA's.

  **Minor**

  - `runServiceWorker({ plugins })` starts each `WorkerPlugin` once, after the PWA's own listeners. A plugin that throws is logged, and the rest still start.
  - `pwa({ plugins })` and `app({ pwa: { plugins } })` take module specifiers. The built-in worker imports each one's default export. An app with its own `src/sw.ts` passes them to `runServiceWorker` instead, and setting both fails the build.

- [#130](https://github.com/pkishorez/monorepo/pull/130) [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1) Thanks [@pkishorez](https://github.com/pkishorez)! - A new UI ships under `ui`, with foundations, components and blocks. The old UI moves to `ui-deprecated`. Dev mode no longer fakes sign-in, the service worker opens every page from the App Shell, and the package now needs Effect 4.1.5.

  **Breaking**

  - Import the old UI from `ui-deprecated` instead of `ui`. Its exports are unchanged. For example, `ui/theme` becomes `ui-deprecated/theme`.
  - The same move applies to `ui/theme/*.css`, `ui/components/*`, `ui/components/hooks/*`, `ui/components/utils`, `ui/components/scroll-styles`, `ui/components/shadow-dom`, `ui/viewers/*` and `ui/input`.
  - Import `@kestack/web-platform/ui-deprecated/theme/global.css` in your app's stylesheet.
  - Move every old-UI component import to `ui-deprecated/components/<name>`. Watch out: `ui/components/<name>` still resolves for `badge`, `button`, `checkbox`, `collapsible`, `command`, `dialog`, `drawer`, `empty`, `field`, `input`, `kbd`, `popover`, `radio-group`, `scroll-area`, `select`, `skeleton`, `spinner`, `switch`, `tabs`, `toast` and `tooltip`. It now gives the new UI's component of that name, which has a different API, so an import left on the old path will not fail to resolve.
  - Use `Markdown` from `ui/blocks/markdown` instead of `MarkdownViewer`. `ui-deprecated/viewers/markdown-viewer` is gone. `Markdown` takes the same props plus `streaming`. `blocksOf` moved there too.
  - Use `ui/blocks/thumb-picker` instead of `recipes/thumb-picker`. `ThumbPicker` keeps the same props.
  - Stop using `ui/form`. It is gone, with no replacement.
  - Use `ui-deprecated/components/toast` instead of `ui/components/sonner`.
  - Use `ui-deprecated/components/drawer` instead of `ui/components/sheet`.
  - Use `ui-deprecated/viewers/file-tree` instead of `ui/components/file-tree`.
  - Import gesture types from `@kestack/use-gesture/types`: `Pointer`, `Pointers` and `Direction`. The gesture hooks now live in `@kestack/use-gesture`. `ui-deprecated/input` still passes through `GestureProvider`, `GestureZone`, `useGesture`, `useSwipe`, `useSidebar` and `usePullToRefresh`, but no longer their types, such as `SwipeOptions` and `GestureState`.
  - Pass `className="mx-auto"` to `GoogleButton` (`ui-deprecated/components/google-button`) if you need it centered. It is now auth-toolkit's button, re-exported. It takes a `label` and a `theme` of `light`, `dark` or `auto`. It grows with its label and loads Google Sans. A `className` you pass is now added to its own classes instead of replacing them.
  - Stop relying on fake sign-in in dev. `app()` (`app/vite`) no longer swaps in auth-toolkit's Fake under `vite dev`. `backend()` (`app/alchemy`) no longer fakes auth under `alchemy dev`. `KESTACK_AUTH` is ignored.
  - Stop relying on `app()` to serve backends at `/rpc-<name>` or to let in Cloudflare tunnel hosts under `vite dev`. It no longer does either.
  - Keep fakes out of production builds. A build fails if any of its chunks carries a fake.
  - Remove Worker RPC: `pwa/rpc/worker`, `pwa/rpc/client` and `WorkerHost` are gone.
  - Call `runServiceWorker()` with no options. It no longer takes any.
  - Remove `navigation.networkTimeoutMs` from `pwa()`. It is gone.
  - Expect pages to load their data over the network. The service worker now answers every page with the App Shell, without the network, so an installed app opens at once at any URL. A page's data comes through the Loader RPC and needs a connection.
  - Stop using `recipes/frame` (`AppShell`, `Frame`, its `Sidebar` and `VimWindow`). It is gone. Compose the frame from the `sidebar`, `header`, `page` and `tab-bar` blocks instead; `examples/shells` shows the usual layouts.
  - Install `effect` `^4.1.5`, and `alchemy` and `@alchemy.run/cloudflare` `2.0.0-beta.87`.

  **Minor**

  - `ui/foundations` gives the new UI's tokens as data, plus `cn`:
    - five themes: `light`, `dark`, `paper`, `midnight` and `forest`
    - text roles and motion
    - layers (`LAYERS`, `STACK`)
    - depth (`ELEVATIONS`, `HAIRLINE`)
    - density that follows the pointer (`SIZES`, `CONTROL_TEXT`)
  - `createTheme` keeps the theme in a cookie. Its `Script` sets the theme before the first paint, and its `useTheme` switches it.
  - `schemeOf` tells whether a theme is light or dark. `dark:` follows the theme's scheme.
  - New stylesheets: `ui/foundations.css`, `ui/styles.css` and `ui/fonts.css`. `ui/composition.md` explains how components combine.
  - New UI components, each at `ui/components/<name>` and built on UI SDK: `badge`, `button`, `checkbox`, `collapsible`, `command`, `copy-button`, `dialog`, `drawer`, `empty`, `field`, `input`, `kbd`, `menu`, `popover`, `radio-group`, `scroll-area`, `segmented-control`, `select`, `skeleton`, `spinner`, `switch`, `tabs`, `toast` and `tooltip`. They are sized for a thumb and get tighter under a mouse.
  - Popups that freeze the page (`popover`, `menu`, `select`, `dialog`, `drawer`) share one dimmed backdrop.
  - `<Dialog phone="drawer">` shows a dialog as a swipeable bottom sheet on a phone.
  - `tabs` lets you swipe between panels and scrub along the tab row.
  - New blocks, each at `ui/blocks/<name>`:
    - `sidebar` and `list`
    - `chat`: `Transcript`, `Message` and `Composer`
    - `prompt-editor`
    - `code`: Lezer highlighting and diffs
    - `markdown`, `gallery` and `thumb-picker`
    - `status-dot`, `stale-banner` and `freshness`, which show how fresh saved data is
  - A `Dialog` shown as a drawer goes down with the keyboard when a field in it loses focus, instead of hanging where the keyboard was until the screen reports the keyboard gone.
  - The `prompt-editor`'s picker opens above the Composer's box, at the same width. It opens while the caret is in a trigger's word, whether typed or returned to.
  - The picker's header names the list and counts the matches. It can minimize the list to a bar until it is tapped or the prompt is sent.
  - The picker lists items that have a `group` under that group, and says so when nothing matches.
  - ↑ and ↓ move through the picker. On a Mac, Ctrl+N and Ctrl+P do too.
  - `pwa/fake` gives `newBuild`, a Fake of a deploy that puts out a newer build. Its control `PutOutNewerBuild` describes what it does. Its Layer gives std-toolkit's `OnOutdated`. `@kestack/std-toolkit` is a new optional peer.
  - `document({ prompts })` and `Pwa`'s `prompts` choose what the PWA asks the user. `update: 'reload'` reloads into a new version without asking. `install: 'off'` never offers install. `PwaPrompts` is their type.
  - `DocumentOptions.theme` takes any theme that has a `Script`, from either the new UI's `createTheme` or the old one's.
  - The service worker caches the Static Data under `/_kabuki/data/`, cache-first. A static page opens complete, and works offline once seen.
  - `DevtoolsDialog` (`recipes/devtools`) opens devtools full screen over a page that the Devtools Dock cannot sit beside.
  - `AccountSwitcherRail` (`recipes/account-switcher`) puts the Account menu's avatar at the bottom of a rail or a sidebar.
  - `CurrentAccount.capabilities` lists what its Layer builds, for a page's `provides`.
  - `recipes/image-viewer`: `ImageViewer` and `ImageButton` show an image over the page to zoom, pan and close. Given a set as `images`, they move through it by swipe, arrows or keys.
  - `DrawerSwipeArea` (`ui-deprecated/components/drawer`) is an edge strip that pulls a Drawer open under the finger.
  - `DiffViewer` takes `showToolbar`. With it off, every option comes from `options`.
  - Every export lists a `@kestack/source` condition that points at the TypeScript source. `app()` uses it under `vite dev`, and `backend()` under `alchemy dev`.
  - `recipes/account-switcher` exports `AccountMenu`, the menu alone, for an app that keeps its Accounts itself.

  **Patch**

  - The service worker no longer saves a page drawn by an older deploy, even one already in the Precache. The home page no longer loads unstyled after a deploy.
  - The PWA's caches, meta tags, Vite plugins and messages are named `web-platform` instead of `pwa-toolkit`. A new version deletes the old caches. Users who dismissed the Install Prompt are asked once more.
  - On a small screen the Install Prompt is a Drawer, so swiping down dismisses it.
  - A dialog opened inside another dialog now closes on a click outside it.
  - With Vim Mode on, a Surface lights up at once, and nothing behind a dialog is blurred.
  - The Devtools Dock keeps the page in its own box and layer, so a page's own `z-index` no longer paints over the devtools.
  - The old UI's stylesheet declares UI SDK's `ui-sdk` layer first and puts the always-on scrollbar on `<html>`, so sticky headers stick in iOS Safari.
  - The Account Switcher describes the Messages it sends: `SignIn`, `SwitchTo`, `SignOut` and `SignOutAll`.
  - The `prompt-editor` applies `autoFocus` under a mouse only, so opening a page with one on a phone no longer opens the keyboard.
  - The `prompt-editor`'s picker reads the word at the caret from the text itself. It now opens for a `/` that a phone keyboard types while composing.
  - The picker opens again when the caret returns to a word where it was dismissed.
  - The picker stays open while the editor has focus, whatever is pressed or scrolled elsewhere. It closes once the editor loses focus.
  - The picker's minimize and show controls work on a touch screen and keep the caret in the editor.
  - A name with `:` or `/`, such as `codex:rescue`, stays matched as it is typed.
  - The picker is drawn inside the Composer's box, just above it, and placed by CSS alone. Before, it was placed from screen measurements and could land behind the keyboard, or above the screen, on a phone with the keyboard up.
  - The picker moves its own highlight and inserts its own chips.
  - A skill is picked on a tap, never by a finger lifted after scrolling the list.
  - The `thumb-picker` shows the list it was opened from behind the open one: to the left, smaller and dimmed, with the row that opened it bright. This replaces the trail of opened lists.
  - When the `thumb-picker` opens a list, the current list moves back to that place as the new one slides in from the right. Going back sends the open list out to the right as the one behind comes forward.
  - Optional props that accept `undefined` say so in their type (`?: T | undefined`).

- Updated dependencies [[`2c5882e`](https://github.com/pkishorez/monorepo/commit/2c5882e4ea195c5078a37b23d11893d3389550b9), [`88e5b16`](https://github.com/pkishorez/monorepo/commit/88e5b16685ccb2024675724e013cf73d568569c2), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1), [`e2b164c`](https://github.com/pkishorez/monorepo/commit/e2b164c318b3134a223a396e786bda14bffdefe2), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1)]:
  - @kestack/auth-toolkit@0.0.7
  - @kestack/kabuki@0.0.6
  - laymos@0.0.18
  - @kestack/std-toolkit@0.0.7
  - use-effect-ts@0.0.13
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
