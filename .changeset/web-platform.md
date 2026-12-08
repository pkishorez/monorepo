---
'@kestack/web-platform': patch
---

A new UI ships under `ui`, with foundations, components and blocks. The old UI moves to `ui-deprecated`. Dev mode no longer fakes sign-in, the service worker opens every page from the App Shell, and the package now needs Effect 4.1.5.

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
- New component `date-time-picker`: `DateTimePicker` picks a day and a time of day as one moment, in epoch milliseconds between `min` and `max`, in the device's time zone. It opens a calendar with month and year selects and the caller's `presets`, with the time under it.
- `markdown` gives `MarkdownEditor`, where Markdown is written as formatted text: Markdown in and out, typed as Markdown or set from a quiet toolbar, with Markdown pasted as text formatted. TipTap is fetched once the page is up. `plainTextOf` reads Markdown as plain words, for a line that previews it.
- `Markdown` takes `breaks`: a single newline breaks the line, as `MarkdownEditor` keeps it.
- A `quiet` Button that is `aria-pressed` keeps the text color on a firmer wash, as a toolbar's toggles do.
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
