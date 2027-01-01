---
'@kestack/web-platform': patch
---

**Breaking**

- **Breaking:** install `effect` `^4.2.2`, from `^4.1.5`.
- **Breaking:** `alchemy` and `@alchemy.run/cloudflare` must be `2.0.0-beta.88`. The first deploy upgrades the Cloudflare state store of the whole account, and an older Alchemy then refuses it: update every project that shares the store together.
- **Breaking:** install `@tailwindcss/vite` `^4.3.5` and `@vitejs/plugin-react` `^6.4.0`. An app that uses `motion` itself moves to `motion` 15, so that there is one copy of it.
- **Breaking:** `@kestack/web-platform/config` gives `defineApp`, which an app's `app.config.ts` default-exports: its id, name and url, and its `mobile` and `desktop` parts. It replaces `defineShell` from `shell/config` and `shell.config.ts`.
- **Breaking:** `ShellUpdate`, `installedBuild` and `shellBehind` are gone from `shell`, and `minBuild` with them. Updates of a website and of its native app are now plugins of their own.
- **Breaking:** `platform()` answers one tagged union of where the page runs: `IosApp`, `AndroidApp`, `DesktopApp` with its `os`, an installed `Pwa` or a `Browser` tab, each with its `device`. `Shell`, `Os`, `Unavailable` and `unavailable` are gone: match the union with Effect's `Match.valueTags`.
- **Breaking:** `nativePlugin(name)` gives the shell's own half of a plugin, or none, in place of `plugin()` and `hasNativeVersion`.
- **Breaking:** `Pwa` tells of a new version only when the app asks. `prompts.update` gains `off`, its new default: pass `prompt` to keep the message, or `reload`.
- **Breaking:** a `Stack` has no `over` or `onBack`. The list goes in a `StackScreen`, and what is opened from it in a `StackNext`, whose `onOpenChange` says when it closes.
- **Breaking:** `TabsList` has no `variant`, and `TabsVariant` is gone. Tabs have one look, the pill in a muted track: take `variant` out.
- **Breaking:** `ui/components/tray` is gone, with `Tray`, `TrayScroll` and `TrayDrawer`.
- **Breaking:** a `ThemeDefinition` of your own needs two more colors, `success` and `warning`. Every theme that ships has them.
- **Breaking:** `primary` is blue, and only for the Button of a screen's one main action. What is on or selected, such as a Switch, a Checkbox or a Progress bar, is `foreground`. A drawing of your own in `primary` most likely wants `foreground`.
- **Breaking:** the colors `sidebar`, its seven others and `chart-1` to `chart-5` are gone, and a `ThemeDefinition` no longer takes them. Use `background`, `border` and `foreground` for a sidebar.
- **Breaking:** the `primary` Badge is gone: use the default, or put a `StatusDot` in it.
- **Breaking:** in a browser, `--keyboard-height`, `keyboard-open:` and `useKeyboard()` no longer tell of the keyboard, and the Document no longer sets `interactive-widget=resizes-content`: the browser moves the whole page above it. In an app's shell they work as before. Take the key out of an `index.html` of your own.
- **Breaking:** the themes `midnight` and `forest` are gone. Whoever had picked one gets the app's default theme.

**Minor**

- `ui/blocks/trail` gives `Trail`, `TrailScreen`, `TrailNext` and `TrailBack`: screens opened one from another. On a phone it is a Stack. From `md` the newest is the largest, and each one before it lies behind it a step smaller.
- `ui/blocks/title-drawer` gives `TitleDrawer`: a place's large title over a line on how it is, opening a drawer with more about it. `TitleDrawerUpdate` is its row that says whether the place is up to date, and `TitleDrawerLoading` the same title while its place still loads.
- `ui/blocks/build-report` gives `BuildReport`: how something's builds went, with the button to build again or stop, and the error to copy.
- `ui/blocks/folder-picker` gives `FolderPicker`: a computer's folders, with the way down to one and a search.
- `ui/blocks/voice-field` gives `VoiceField`: dots that move with a voice while the app listens.
- `ui/components/progress` gives `Progress`: a thin bar that fills smoothly as work goes on, read out as a progress bar.
- A `Stack` given `open` keeps a closed screen with its scroll and all it holds, and on a phone a swipe left draws it back in. `useStackOpen` and `useTrailOpen` say whether the screen they are called in is open.
- `StackOver` lets the next screen of a Stack or Trail cover more than its own Stack on a phone, such as the app's tab bar too, so the bar never has to move away and back.
- `TabsPanels` takes `anywhere`: a swipe starts anywhere on the Stack or Trail screen, its header and dock too. While a closed screen is kept, a swipe left brings that back first.
- `Activity` takes `since`, and counts up how long it has been.
- `StatusDot` draws `ready` in green and has a new tone `waiting`, in amber, for what waits for a person.
- `ContextMenu` takes `align`, `SwipeRow` takes `returns`, `AccountMenu` takes `onSettings`, and `Page` takes `notices`, messages above its content that fade in as the content makes room.
- `setReduceMotion('system' | 'on' | 'off')` in `ui/foundations` keeps motion down, or lets it play, whatever the device says. Every component, `motion-reduce:` and `motion-safe:` follow it, as do `useReduceMotion()` and `isMotionReduced()`.
- `ui/blocks/settle` gives `Settle`: things in a column that come, go and change places in view, in answer to a press, and never on a `Trail`'s screen behind another. `List` takes `settles`, for its rows.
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
- `ToastNotice` is a toast for what the app's state says: it shows once, leaves after a few seconds or as soon as the state goes, and `onGone` clears the state.
- `press` is the class for how a control answers a finger, `--press-depth` how far it goes, and `ease-land` the spring it lands with.
- A `Button` rolls its label when the words change, and `labels` keeps room for the widest one, so nothing beside it moves. `ui/components/roll` gives `Roll`, the same for an icon or any other words.

**Patch**

- In an app's shell a `Composer` glides with the keyboard, where it jumped.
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
- A message just sent goes to the top of a `Transcript` also in a screen that is still sliding in, and the view keeps its place when its size changes.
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
