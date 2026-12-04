---
'@kestack/web-platform': patch
---

The new UI arrives under `ui`, with its foundations, components and blocks, and the UI apps drew with until now moves to `ui-deprecated`. Dev mode no longer fakes sign-in, the service worker opens every page from the App Shell, and the package moves to Effect 4.1.5.

**Breaking**

- The old UI moves from `ui` to `ui-deprecated`, its exports unchanged: `ui/theme` becomes `ui-deprecated/theme`, and the same for `ui/theme/*.css`, `ui/components/*`, `ui/components/hooks/*`, `ui/components/utils`, `ui/components/scroll-styles`, `ui/components/shadow-dom`, `ui/viewers/*` and `ui/input`. An app's stylesheet now imports `@kestack/web-platform/ui-deprecated/theme/global.css`.
- Watch out: `ui/components/<name>` still resolves for `badge`, `button`, `checkbox`, `collapsible`, `command`, `dialog`, `drawer`, `empty`, `field`, `input`, `kbd`, `popover`, `radio-group`, `scroll-area`, `select`, `skeleton`, `spinner`, `switch`, `tabs`, `toast` and `tooltip`, but now to the new UI's component of that name, with a different API. An import left on the old path does not fail to resolve; move it to `ui-deprecated/components/<name>`.
- `ui-deprecated/viewers/markdown-viewer` is gone, and `MarkdownViewer` with it: use `Markdown` from `ui/blocks/markdown`, which takes the same props plus `streaming`, and `blocksOf`, which moved there too.
- `recipes/thumb-picker` is gone: `ThumbPicker` is now `ui/blocks/thumb-picker`, with the same props.
- `ui/form` is gone, with no replacement. `ui/components/sonner`, `ui/components/sheet` and `ui/components/file-tree` are gone: use `ui-deprecated/components/toast`, `ui-deprecated/components/drawer` and `ui-deprecated/viewers/file-tree`.
- The gesture hooks now live in `@kestack/use-gesture`. `ui-deprecated/input` still exports `GestureProvider`, `GestureZone`, `useGesture`, `useSwipe`, `useSidebar` and `usePullToRefresh`, passed through, but no longer their types, such as `SwipeOptions` and `GestureState`: take `Pointer`, `Pointers` and `Direction` from `@kestack/use-gesture/types`.
- `GoogleButton` (`ui-deprecated/components/google-button`) is now auth-toolkit's, re-exported. It takes a `label` and a `theme` of `light`, `dark` or `auto`, grows with its label, and loads Google Sans. It no longer centers itself (pass `className="mx-auto"`), and a `className` is added to its own rather than replacing them.
- `app()` (`app/vite`) no longer swaps in auth-toolkit's Fake under `vite dev`, serves backends at `/rpc-<name>` or lets in Cloudflare tunnel hosts, and `backend()` (`app/alchemy`) no longer fakes auth under `alchemy dev`; `KESTACK_AUTH` is ignored. A build any of whose chunks carries a fake now fails.
- Worker RPC is gone: `pwa/rpc/worker`, `pwa/rpc/client` and `WorkerHost`. `runServiceWorker()` takes no options.
- The service worker answers every page with the App Shell, with no network, so an installed app opens at once at any URL; a page's data comes through the Loader RPC and needs a connection. `pwa()`'s `navigation.networkTimeoutMs` is gone.
- Peers: `effect` is now `^4.1.5`, and `alchemy` and `@alchemy.run/cloudflare` are `2.0.0-beta.87`.

**Minor**

- `ui/foundations`: the new UI's tokens as data, with five themes (`light`, `dark`, `paper`, `midnight`, `forest`), text roles, motion, layers (`LAYERS`, `STACK`), depth (`ELEVATIONS`, `HAIRLINE`) and density that follows the pointer (`SIZES`, `CONTROL_TEXT`), plus `cn`. `createTheme` keeps the theme in a cookie, sets it before the first paint with its `Script` and switches it with its `useTheme`, `schemeOf` says whether a theme is light or dark, and `dark:` follows the theme's scheme. Stylesheets come as `ui/foundations.css`, `ui/styles.css` and `ui/fonts.css`, and `ui/composition.md` says how components combine.
- New UI components, each at `ui/components/<name>` on UI SDK, sized for a thumb and tighter under a mouse: `badge`, `button`, `checkbox`, `collapsible`, `command`, `copy-button`, `dialog`, `drawer`, `empty`, `field`, `input`, `kbd`, `menu`, `popover`, `radio-group`, `scroll-area`, `segmented-control`, `select`, `skeleton`, `spinner`, `switch`, `tabs`, `toast` and `tooltip`.
- Popups that hold the page still (`popover`, `menu`, `select`, `dialog`, `drawer`) share one dim, and `<Dialog phone="drawer">` shows a dialog as a swipeable bottom sheet on a phone. `tabs` swipes between panels and can be scrubbed along its row.
- New blocks, each at `ui/blocks/<name>`: `app-shell` (a rail, a nested panel and the page, a drawer on a phone, with `foot` and `dimmed` entries), `sidebar`, `list`, `chat` (`Transcript`, `Message`, `Composer`), `prompt-editor`, `code` (Lezer highlighting and diffs), `markdown`, `gallery`, `thumb-picker`, and `status-dot`, `stale-banner` and `freshness` for showing how fresh saved data is.
- The `prompt-editor`'s picker opens above the Composer's box, as wide as it, while the caret is in a trigger's word, typed or come back to. Its head names the list and counts what matches, and minimizes it to a bar until it is tapped or the prompt is sent; items with a `group` are listed under it, and when nothing matches it says so. ↑ and ↓, or Ctrl+N and Ctrl+P on a Mac, move through it.
- `pwa/fake` gives `newBuild`, a Fake of a deploy putting out a newer build, whose control `PutOutNewerBuild` says what it does and whose Layer gives std-toolkit's `OnOutdated`. `@kestack/std-toolkit` is a new optional peer.
- `document({ prompts })` and `Pwa`'s `prompts` choose what the PWA asks: `update: 'reload'` reloads into a new version without asking, and `install: 'off'` never offers install. `PwaPrompts` is their type.
- `DocumentOptions.theme` takes any theme with a `Script`, the new UI's `createTheme` or the old one's.
- The service worker keeps the Static Data under `/_kabuki/data/`, cache-first, so a static page opens whole, and offline once seen.
- `DevtoolsDialog` (`recipes/devtools`) opens devtools full screen over a page the Devtools Dock cannot sit beside.
- `AccountSwitcherRail` (`recipes/account-switcher`) puts the Account menu's avatar at the foot of an App Shell's rail, and `CurrentAccount.capabilities` lists what its Layer builds, for a page's `provides`.
- `recipes/image-viewer`: `ImageViewer` and `ImageButton` show an image over the page to zoom, pan and close, and move through a set given as `images`, by swipe, arrows or keys.
- `DrawerSwipeArea` (`ui-deprecated/components/drawer`) is an edge strip that pulls a Drawer open under the finger.
- `DiffViewer` takes `showToolbar`; with it off, it reads every option from `options`.
- Every export lists a `@kestack/source` condition pointing at the TypeScript source. `app()` asks for it under `vite dev`, and `backend()` under `alchemy dev`.

**Patch**

- The service worker no longer saves a page drawn by an older deploy, even a page already in the Precache, so the home page no longer loads unstyled after a deploy.
- The PWA's caches, meta tags, Vite plugins and messages are named `web-platform` rather than `pwa-toolkit`; a new version deletes the old caches, and someone who dismissed the Install Prompt is asked once more.
- The Install Prompt is a Drawer on a small screen, so a swipe down dismisses it.
- A dialog opened inside another dialog closes on a click outside it.
- The Frame recipe's header no longer lays the page out on every change to it, and with Vim Mode on a Surface lights at once and nothing behind a dialog is blurred.
- The Devtools Dock keeps the page in its own box and layer, so a page's own `z-index` no longer paints over the devtools, and `VimWindow` fits a box with a height.
- The old UI's stylesheet declares UI SDK's `ui-sdk` layer first and sets the always-on scrollbar on `<html>`, so sticky headers stick in iOS Safari.
- The Account Switcher describes the Messages it sends: `SignIn`, `SwitchTo`, `SignOut` and `SignOutAll`.
- The `prompt-editor` takes `autoFocus` under a mouse only, so on a phone opening a page with one no longer opens the keyboard.
- The `prompt-editor`'s picker reads the word at the caret from the text itself, so it opens for a `/` a phone's keyboard types while composing, and again when the caret comes back to a word it was dismissed in. It stays open while the editor has focus, whatever is pressed or scrolled elsewhere, and closes once the editor loses focus. Its minimize and show controls work on a touch screen and keep the caret in the editor, and a name with `:` or `/`, such as `codex:rescue`, stays matched as it is typed.
- The `prompt-editor`'s picker is drawn inside the Composer's box, just above it, placed by CSS alone, and moves its own highlight and puts in its own chips. A popup placed from measurements of the screen landed behind the keyboard, or above the screen, on a phone with the keyboard up. A skill is picked on a tap, never by a finger lifted after scrolling the list.
- The `app-shell`'s drawer takes a phone's whole width, the page moved wholly aside, rather than 85% of it.
- The `thumb-picker` shows the list it was opened from behind the open one, to the left, smaller and dimmed, with the row that opened it bright, in place of a trail of the lists opened. Opening moves the list you were in back to that place as the new one slides in from the right; going back sends the open list out to the right as the one behind comes forward.
- Optional props that accept `undefined` say so (`?: T | undefined`).
