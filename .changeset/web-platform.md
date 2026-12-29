---
'@kestack/web-platform': patch
---

**Breaking:** `@kestack/web-platform/config` gives `defineApp`, which an app's `app.config.ts` default-exports: its id, name and url, and its `mobile` and `desktop` parts. It replaces `defineShell` from `shell/config`, and `ShellUpdate` takes the app as `app`.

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

`ui/blocks/trail` gives `Trail`, `TrailScreen`, `TrailNext` and `TrailBack`: screens opened one from another. On a phone it is a Stack. From `md` the newest is the largest, and each one before it lies behind it a step smaller, the far ones as strips with their names. The cursor resting on one slides the later ones aside, a right-click on one closes them, and new content fades in, also when it was opened while the Trail was hidden. `align="center"` keeps them all around the centre.

`Header` and `SidebarHeader` keep 8px above their row, 16px from `md`, or the notch where that is taller, so their buttons no longer sit against the top of the window. Where there is no notch both are 60px tall, 68px from `md`. A `Launcher` that fills the screen keeps the same room.

`ui/styles.css` sets `--safe-top`, `--safe-right`, `--safe-bottom` and `--safe-left` to what the device covers of each edge, and every part keeps clear of the notch by them. A page in a frame, where `env()` is 0, sets them on `<html>` to what its host says.

In a one-line row of a `List`, the checkbox or dot is centered inside a `label` too.

`app/vite` gives `writeManifest`, for a site on plain Vite that ships as a native app.

A Drawer's dim and blur fade in with it, on its own curve: they were inside an element that was itself fading, where a browser can't blur, so the blur snapped in at the end. `ListGlyph` is the soft square that leads a row that is a thing, such as an App or a Computer. A sandboxed frame, which may keep nothing itself, follows its parent's theme.

`TitleDrawer` is a place's large title over a line on how it is, and opens a drawer with tabs of more about it.

`AccountMenu` takes `onSettings`, for a last row that opens the app's settings.

`Page` takes `notices`, messages above its content: each fades in and the content glides to make room. A change of a `TitleDrawer`'s line fades too.

`ui/shell.css`, imported after `ui/styles.css`, is for an app that is one fixed screen: the page never scrolls, bounces or shows a scrollbar, only what is inside it does.

A `Skeleton` fades in only after half a second, so what loads quickly is simply there. `animate-shown-late` does the same for anything else that says something is loading. `TitleDrawerLoading` is a `TitleDrawer` whose place is still loading: its title is there at once, and what it waits for is said late.

`watchKeyboard` works in a frame too, by seeing the frame shrink, so a Dialog there uses all the room above the keyboard instead of about half of it.

**Breaking:** A `Stack` has no `over` or `onBack`: the list goes in a `StackScreen`, and what is opened from it in a `StackNext`, whose `onOpenChange` says when it closes. Given `open`, a closed screen is kept with its scroll and all it holds, and on a phone a swipe left draws it back in, under the finger. A `Trail` has the same parts. `useStackOpen` and `useTrailOpen` say whether the screen they are called in is open, so a video can pause once it is closed.

`TitleDrawer` takes `line={null}` for a place with nothing to say, `opensOn` for the tab it opens on, and shows a single section with no tabs. `TitleDrawerUpdate` is a row of its `List` that says whether the place is up to date and when it was released, with the button to check for an update or to start the one that waits.

A `Gallery` item with more than its picture on the page, such as a line under it, opens fitted to the screen. It opened zoomed in, and off to one side.

A `TrailNext`, or a `StackNext`, may be anywhere inside its screen, not only beside it, so a part deep in a page can open the next screen.

The themes have two more colors, `success` and `warning`, in every theme and readable as text. A `ThemeDefinition` of your own needs both.

`StatusDot` draws `ready` in green and has a new tone `waiting`, in amber, for what waits for a person. It is 6px, and 8px when `large`. An app's own `--status-ready` still wins, and `--status-waiting` is new.

`TitleDrawer` has no dot before its line when all is well. `TitleDrawerUpdate` is quieter: two short lines and one small button, with an amber dot while an update waits.

A `Trail` in the centre stays there. Closing a dialog could scroll its screen to the left edge.

`ui/blocks/build-report` gives `BuildReport`: how something's builds went, with the button to build again or stop, the error to copy, how long it took, how large it is, and the last few. `ui/blocks/folder-picker` gives `FolderPicker`: a computer's folders, with the way down to one and a search.

A long fact in a `TitleDrawer`, such as a path, wraps and leaves its label room.

A `Dialog` or `Drawer` opened beside a `Trail`’s screens can be clicked. The clicks went to the page behind it.

A `Stack` or `Trail` given several screens of which none is there opens nothing. It covered the page with an empty one.

A message just sent goes to the top of a `Transcript` also in a screen that is still sliding in, and the view keeps its place when its size changes.

A `TrailScreen` never grows from nothing as it opens.

`TitleDrawer` takes a `label`, for a title that needs more words read out than shown.

A long name in a `Button` is cut short with an ellipsis when its text has `truncate`. It ran out over both edges.
