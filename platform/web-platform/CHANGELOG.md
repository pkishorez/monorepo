# @kestack/ui-toolkit

## 0.0.9

### Patch Changes

- [`13e157d`](https://github.com/pkishorez/monorepo/commit/13e157df48dc6ea3da39fdaf4dd0bdf4ac447fdb) Thanks [@pkishorez](https://github.com/pkishorez)! - **Breaking**

  - **Breaking:** install `effect` `^4.2.2`, from `^4.1.5`.
  - **Breaking:** `alchemy` and `@alchemy.run/cloudflare` must be `2.0.0-beta.88`. The first deploy upgrades the Cloudflare state store of the whole account, and an older Alchemy then refuses it: update every project that shares the store together.
  - **Breaking:** install `@tailwindcss/vite` `^4.3.5` and `@vitejs/plugin-react` `^6.4.0`. An app that uses `motion` itself moves to `motion` 15, so that there is one copy of it.
  - **Breaking:** `@kestack/web-platform/config` gives `defineApp`, which an app's `app.config.ts` default-exports: its id, name and url, and its `mobile` and `desktop` parts. It replaces `defineShell` from `shell/config` and `shell.config.ts`.
  - **Breaking:** `ShellUpdate`, `installedBuild` and `shellBehind` are gone from `shell`, and `minBuild` with them. Updates of a website and of its native app are now plugins of their own.
  - **Breaking:** `platform()` answers one tagged union of where the page runs: `IosApp`, `AndroidApp`, `DesktopApp` with its `os`, an installed `Pwa` or a `Browser` tab, each with its `device`. `Shell`, `Os`, `Unavailable` and `unavailable` are gone: match the union with Effect's `Match.valueTags`.
  - **Breaking:** `nativePlugin(name)` gives the shell's own half of a plugin, or none, in place of `plugin()` and `hasNativeVersion`.
  - **Breaking:** `Pwa` tells of a new version only when the app asks. `prompts.update` gains `off`, its new default: pass `prompt` to keep the message, or `reload`.
  - **Breaking:** a `Stack` has no `over` or `onBack`. The list goes in a `StackScreen`, and what is opened from it in a `StackNext`, whose `onOpenChange` says when it closes.
  - **Breaking:** `TabsList` has no `variant`, and `TabsVariant` is gone. Tabs are a pill in a muted track: take `variant` out, or give `look="line"` for a line under the tab.
  - **Breaking:** `ui/components/tray` is gone, with `Tray`, `TrayScroll` and `TrayDrawer`.
  - **Breaking:** a `ThemeDefinition` of your own needs two more colors, `success` and `warning`. Every theme that ships has them.
  - **Breaking:** `primary` is blue, and only for the Button of a screen's one main action. What is on or selected, such as a Switch, a Checkbox or a Progress bar, is `foreground`. A drawing of your own in `primary` most likely wants `foreground`.
  - **Breaking:** the colors `sidebar`, its seven others and `chart-1` to `chart-5` are gone, and a `ThemeDefinition` no longer takes them. Use `background`, `border` and `foreground` for a sidebar.
  - **Breaking:** the `primary` Badge is gone: use the default, or put a `StatusDot` in it.
  - **Breaking:** in a browser, `--keyboard-height`, `keyboard-open:` and `useKeyboard()` no longer tell of the keyboard, and the Document no longer sets `interactive-widget=resizes-content`: the browser moves the whole page above it. In an app's shell they work as before. Take the key out of an `index.html` of your own.
  - **Breaking:** the themes `midnight` and `forest` are gone. Whoever had picked one gets the app's default theme.
  - **Breaking:** `Transcript` has no `follow`: take it out. It always follows its end, until the reader scrolls away.

  **Minor**

  - `ui/components/brand-icons` gives the logos of Claude, ChatGPT, Gemini, Grok, GitHub Copilot, OpenCode and other AI companies, each a component, such as `ClaudeIcon`.
  - `ui/blocks/trail` gives `Trail`, `TrailScreen`, `TrailNext` and `TrailBack`: screens opened one from another. On a phone it is a Stack. From `md` the newest is the largest, and each one before it lies behind it a step smaller.
  - `ui/blocks/title-drawer` gives `TitleDrawer`: a place's large title over a line on how it is, opening a drawer with more about it. `TitleDrawerUpdate` is its row that says whether the place is up to date, and `TitleDrawerLoading` the same title while its place still loads.
  - `ui/blocks/build-report` gives `BuildReport`: how something's builds went, with the button to build again or stop, and the error to copy.
  - `ui/blocks/folder-picker` gives `FolderPicker`: a computer's folders, with the way down to one and a search.
  - `ui/blocks/voice-field` gives `VoiceField`: dots that move with a voice while the app listens.
  - `ui/components/slider` gives `Slider`: one value along a line, dragged or pressed, each step felt as it is reached. `hasStops` draws a dot at each.
  - `TabsList` takes `look="line"`: the tab on is underlined, for tabs inside a drawer.
  - `DialogContent` takes `hasClose`: false leaves out the ×, for a tall drawer with a Done at the thumb.
  - `ComposerFrame` is a composer's form alone, for one an app draws itself, and `ComposerTextarea` takes `className`.
  - `ui/components/progress` gives `Progress`: a thin bar that fills smoothly as work goes on, read out as a progress bar.
  - A `Stack` given `open` keeps a closed screen with its scroll and all it holds, and on a phone a swipe left draws it back in. `useStackOpen` and `useTrailOpen` say whether the screen they are called in is open.
  - `StackOver` lets the next screen of a Stack or Trail cover more than its own Stack on a phone, such as the app's tab bar too, so the bar never has to move away and back.
  - `TabsPanels` takes `anywhere`: a swipe starts anywhere on the Stack or Trail screen, its header and dock too. While a closed screen is kept, a swipe left brings that back first.
  - `Activity` takes `since`, and counts up how long it has been.
  - `StatusDot` draws `ready` in green and has a new tone `waiting`, in amber, for what waits for a person.
  - `ContextMenu` takes `align`, `SwipeRow` takes `returns`, `AccountMenu` takes `onSettings`, and `Page` takes `notices`, messages above its content that fade in as the content makes room.
  - `setReduceMotion('system' | 'on' | 'off')` in `ui/foundations` keeps motion down, or lets it play, whatever the device says. Every component, `motion-reduce:` and `motion-safe:` follow it, as do `useReduceMotion()` and `isMotionReduced()`.
  - `ui/blocks/settle` gives `Settle`: things in a column that come, go and change places in view, whatever changed them, and never on a `Trail`'s screen behind another. `List` takes `settles`, for its rows.
  - `HeaderTitle` takes `large`, for the page an app opens on, and `AccountList` is the rows of the account switcher alone, for an app that keeps who is signed in itself.
  - `ListGlyph` is the soft square that leads a row that is a thing. `ui/foundations` exports `useLarge`, and `ui/components/resizable` exports `useDefaultLayout`.
  - `ui/shell.css`, imported after `ui/styles.css`, is for an app that is one fixed screen: the page never scrolls, only what is inside it does.
  - `app()` writes `/__manifest.json` for an app with an `app.config.ts`: its id, version, build time, entry page, every file with its sha256 and size, and the version of each native plugin the website uses. A new door, `manifest`, gives `AppManifest`, `MANIFEST_PATH` and `ManifestFile`.
  - `app/website` gives `copyWebsite`, which copies the built website into a native app. `app/vite` gives `writeManifest`, for a site on plain Vite that ships as a native app.
  - `ui/styles.css` sets `--safe-top`, `--safe-right`, `--safe-bottom` and `--safe-left` to what the device covers of each edge. A page in a frame sets them on `<html>` to what its host says.
  - `ui/components/loader` gives `Loader`: it covers a screen until all of it is ready, then lets go. What is ready within half a second shows no loader, and dots that did come in stay long enough to be seen, so nothing flickers.
  - `shadow-popup` is the shadow of what floats with a border of its own: a menu, a dialog, a toast.
  - `ui/foundations` gives `feedback`, which says that a moment came, such as `sent` or `done`, and `onFeedback`, which hears every one, so an app plays its sounds in one place. The components say their own.
  - `onHaptic` hears which haptic to play, one for each touch, for `@kestack/plugin-haptics`. A `Button` and a `Pressable` take `haptic`: `firm`, `light` or `none`.
  - `RadioRow` and `CheckboxRow` are a radio and a checkbox with their name and a caption in one label, as `SwitchRow` is: the whole row sinks, and picks.
  - `ListOption` is a row that is one of a few choices, picked with one press, and `List` takes `card`, which puts its rows on one surface.
  - `Pressable` is a button with no look of its own, for what no `Button` fits. It sinks and is felt as every button is.
  - `ToastNotice` is a toast for what the app's state says: it shows once, leaves after a few seconds or as soon as the state goes, and `onGone` clears the state. Its `type` may be `success` or `error`.
  - `press` is the class for how a control answers a finger, `--press-depth` how far it goes, and `ease-land` the spring it lands with.
  - A `Button` rolls its label when the words change, and `labels` keeps room for the widest one, so nothing beside it moves. `ui/components/roll` gives `Roll`, the same for an icon or any other words.
  - The `saving` block shows how far a change is, beside what changed: dimmed on its way, “In queue” while it waits, a check that lands once it is saved, and a button to why it was refused, with Discard and Try again.
  - `Transcript` takes `id`, under which it remembers how tall its messages are, so a chat opened again is right at once. `keeps` says which messages stay loaded a little longer out of view, such as one with a page in a frame.
  - `Steps`, `AgentRow`, `AgentState`, `Media`, `MediaRow`, `FileRow` and `FileLink` are what a reply in a chat holds besides words: what was done in one line that counts up, another agent at work, and pictures, videos and files.
  - `Markdown` takes `file`: what to draw for a link or a picture whose address is a path on a computer.

  **Patch**

  - A page opened in a `Stack` is there sooner.
  - In an app's shell a `Composer` glides with the keyboard, where it jumped.
  - On a desktop, a screen opened in a `Trail` with the keyboard takes its focus, and gives it back as it closes.
  - A video in `Markdown` pauses once it is out of sight.
  - `Activity` says hours from an hour on: “3h 0m”.
  - A `Transcript` keeps its end in view when the keyboard makes it shorter, for a reader who is at the end.
  - Under a mouse a press goes a third as far and lands at once. A `Switch`, a `SwitchRow` and other rows keep their size.
  - A `Switch` slides as smoothly off as on. Its thumb started so fast that going off looked instant.
  - A `SwipeRow` and a held `ContextMenu` no longer make a browser buzz by themselves: `@kestack/plugin-haptics` plays them, so one switch turns all of it off.
  - A press on a tab answers at once: its mark slides in 150ms, and with a mouse the panel switches with no slide. Only a finger or a pen scrubs a row of tabs.
  - On iPhone, a swipe between tabs no longer stops halfway.
  - `Header` and `SidebarHeader` keep room above their row, or the notch where that is taller, so their buttons no longer sit against the top of the window.
  - A `TabBar` is gone while the keyboard is up, so what is above it sits right on the keyboard. A `Composer` whose Send is off no longer looks as if its field were too, and Send is quiet until there is something to send.
  - A `Skeleton` fades in only after half a second, so what loads quickly is simply there. `animate-shown-late` does the same for anything else.
  - A Drawer's dim and blur fade in with it, where the blur snapped in at the end.
  - `Pwa` registers no service worker in a native app.
  - In a frame, a Dialog uses all the room above the keyboard, and a sandboxed frame follows its parent's theme.
  - A `Gallery` item with more than its picture opens fitted to the screen. It opened zoomed in, and off to one side.
  - A `Transcript` stays at the end it opened on, until the reader scrolls or sends. It was left above the end when a card, a picture or newer messages were drawn late.
  - A `Transcript` keeps its place on iPhone after it was hidden, such as in a tab left for another. It came back at the top.
  - A `Transcript` never moves what is read, whatever is drawn, measured or added above or below it, also when a message changes height by itself or an iPhone's momentum scrolls it.
  - A `Transcript` lets go of its end at the smallest scroll up, also one by find in page or by selecting text, and takes it again only when scrolled down to it.
  - In a `Transcript`, the button to the latest message glides there and stays, on iPhone too, where momentum undid it. It is round, 44px, and has a dot once there is something new below.
  - A message just sent glides to the middle of a `Transcript`, also in a screen that is still sliding in. The reply fills the room under it, and is then followed. A touch stops any glide.
  - A long name in a `Button` is cut short with an ellipsis when its text has `truncate`. In a one-line row of a `List`, the checkbox or dot is centered inside a `label` too.
  - The DevTools pipe of `vite dev` takes only a page of its own site, so a page on a tunnel reaches DevTools with nothing to set.
  - The Account menu leaves for Google at once, without the Login Screen.
  - A `Spinner` is two dots that come together and part, in place of a ring that turns. A busy `StatusDot` and an `Activity` draw the same.
  - A press is seen, even the quickest tap: a button sinks at once and springs back. A `Checkbox` draws its check, and on touch it, a `Radio` and a `Switch` are larger. In a `Label`, a checkbox or a radio sinks with its words.
  - Behind a `SwipeRow` is one solid color, and its words grow with the finger, then pop where letting go will act.
  - A `Menu` and a `ContextMenu` dim the page, as a `Select` and a `Popover` do. The page does not scroll under any of them, and what opened them stays bright, on iPhone too.
  - On touch, rows, tabs, menu options and switches sink under the finger as a button does, with no wash.
  - A long press opens a `ContextMenu` in 350ms, where it took 500ms.
  - In the dark theme, menus, dialogs and toasts stand clear of what is under them: a lighter fill, an edge of light and a deeper shadow.
  - Red, quiet text and the focus ring have more contrast in the light theme, and red in paper. A toast's success and warning icons have their color.
  - Every swipe acts at the same point: 40% of the way with its momentum, or on a 500px/s flick. A Drawer, a Launcher, a Sidebar, a Stack, a Trail, a Watch and a `SwipeRow` each had a number of its own.
  - Every swipe that closes or acts is felt as one light tap at the point where letting go acts. A swipe between tabs is not felt.
  - On a Stack or Trail screen, a swipe from the left edge always goes back, even over a `SwipeRow` that goes right.
  - A tap on the dim beside an open `Sidebar` shuts it right up to the screen's edge. The last 24px ignored it.
  - A `Sidebar` is felt as it opens and shuts, and a `SidebarLink` as it is pressed: one light tap each.
  - Picking a theme fades the whole page once, where the browser has View Transitions, a phone app included. It swapped at once.
  - A menu, a submenu and a popover open where their button lies at rest, and stay there while it sinks and springs back.
  - A page made by a tool that runs on `tsx` starts on its theme. It had no colors, and thick borders.
  - A menu, select or popover that is closed no longer keeps a full-screen layer. In Chrome, a list of about 100 rows with a `ContextMenu` each left parts of the page unpainted.
  - A `Stack` no longer slides its next screen past its place on iPhone when code focuses a button and then presses it.
  - A toast is felt and heard once, as it comes. One that waited behind others played again each time closing another made room for it.
  - On a phone, a line at the edge of one `TabsPanel` no longer shows beside the tab next to it.

- Updated dependencies [[`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1), [`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1), [`b914eef`](https://github.com/pkishorez/monorepo/commit/b914eef93eb0052fd51d4f5aeb09c797e6b65b4a), [`2a3dde1`](https://github.com/pkishorez/monorepo/commit/2a3dde147ca98d0ffac2954229a4355a079aab10)]:
  - @kestack/auth-toolkit@0.0.9
  - @kestack/kabuki@0.0.9
  - @kestack/std-toolkit@0.0.9
  - @kestack/use-gesture@0.0.9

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
