# A Plugin UI is pages under its name, mounted from one list

> **Status:** partly replaced. How a Plugin UI is drawn, the stack of screens
> and the columns beside them, is [ADR 0028](./0028-the-app-is-a-rail-a-nested-panel-and-a-page.md)'s now:
> a Plugin hands the App a `View` and a `Nested`, and `PluginUi.home` and
> `empty` are gone. That its screens are pages under its name stands.
>
> Since [ADR 0033](./0033-a-plugin-ships-as-a-package-from-one-of-two-registries.md), the list in `plugins.ts`, `PluginUi.make` and the
> Device's Replicas for Plugins are gone too: each page ships in its
> Package, runs its own Kabuki tree under PluginHost at
> `/plugins/<name>?at=<path>`, and binds its own Replicas. Its Instances,
> its API and the Status Page reach it as before, through `PluginLinks`.

A Plugin's screens are pages of the App's one router, under
`/plugins/<name>`, as the App's own are. Its `ui` door exports one object,
made with `PluginUi.make`: its name, title and icon, its root page's
definition and build, the View that draws it, the Replicas its pages keep,
and, if it likes, what fills the main area from 1024px while its list
stands alone. The App keeps one list of
them, `cloud/src/app/logic/shared/plugins.ts`, mounts every root page under
the Device, draws it through the list, and never names a Plugin anywhere
else.

A Plugin draws everything below its root page however it likes: one
Instance at a time, every Instance merged, or anything else. The App hands
it the same three things whatever it draws:

- **Its Instances**, as data: every Computer of the Account, whether it can
  be reached, and this Plugin's Instances on it with their Status. A
  Computer with none does not run the Plugin. Each Computer's tunnel URL
  comes with it, only to draw an Asset Ref, which is public by
  [ADR 0025](./0025-a-plugin-serves-its-assets-folder-without-the-key.md);
  no Key does, so nothing secret reaches a Snapshot, a saved log or DevTools.
  Signed out, it lists no Computer at all.
- **Its own API**, typed by its Plugin Contract:
  `(yield* PluginUi.rpc(contract)).at(instance)` is a client for that
  Instance, or `null` while it cannot be reached. The tunnel URL, the Key,
  its rotation and the Release the UI was built for stay behind it.
- **`Store`**, the Account's own IndexedDB, for its Replicas.

Nothing goes back: a Plugin UI sends no events to the App. Back is the
router's. Every screen is a URL, the Stack draws the history entry below
the one shown, and a swipe is Back, so a swipe and the URL never disagree;
from 1024px the Stack stands a `column` screen beside the main one, with no
swipe. A Plugin moves between its own pages with Routes it builds itself,
`PluginUi.route(contract, page)`, since a Route is plain nested data; it
never imports the App's router. The App lends it two moves, as Commands:
`PluginUi.home`, for its root screen's Back when a deep link left nothing
below it, and `PluginUi.status`, to an Instance's Status Page.

This replaces the Plugin UI as it was: one App page at `/plugins/:plugin`
holding a child per Plugin, each handed its own Props (`pick`, `initial`)
and emitting `Upped`, `StatusOpened` or `SettingsOpened` back, with the App
checking a Plugin's name in several places. The levels of
[ADR 0018](./0018-the-app-is-built-in-levels.md) stay.

## Considered Options

- **A slot in Kabuki that takes any Actor of one shape**, filled by key:
  rejected. A Kabuki feature for one app's Plugins, when the Plugins are
  ours and known when the App is built.
- **One child per Plugin under one App page**, handed Props: rejected. A
  Plugin's inner screens would not be URLs, so a swipe and the address bar
  could disagree, and each Plugin built its own Stack inside the App's.
- **A layout the Plugin declares**, one Instance or every one: rejected. The
  Plugin decides what it draws; the App needs to know nothing of it.
- **The Key in the Instances**, for a Plugin to call its Instances itself:
  rejected. It changes hourly, the tunnel URL on every restart, and data is
  recorded where a Key must not be.
- **Plugin UIs loaded from each Computer at run time**: put off. Their code
  would run in the App beside every Key, so it needs its own sandbox, and
  [ADR 0001](./0001-in-house-plugins-built-into-the-connect-app.md) builds
  them into the App.

## Consequences

- Adding a Plugin is its folder, one line in `plugins.ts` (and in
  `fake.ts`, for the server fake mode runs in the tab), and its
  `cloud/package.json` dependency. `check:plugins` fails when a Plugin with
  a `ui` door is missing from the list. Tailwind reads every Plugin's `ui`
  folder by one glob.
- The Status Page opens a Plugin at its root page.
- A Plugin's Replicas are named for it, so two Plugins never share a table.
  The Device binds every Plugin's Replicas once, beside `PluginLinks`: a
  root page is drawn twice, shown and below, and binding there would bind
  them twice.
- `rpc.need(instance)` fails with `PluginUnreachable` where `at` gives
  `null`, so a sync or a write retries or says why instead of waiting.
- `PluginUi` lives beside the server's `Plugin`, in
  `@kestack/connect/plugin/ui`, and imports no React: the App's types check
  that each Plugin fits as it mounts it.
- A Plugin UI is tested as the App mounts it: `@kestack/connect/plugin/testing`
  puts its root page under a router of its own, with a `PluginLinks` that
  records each move.
- A deep link has nothing below it, so on a wide screen a column a Plugin
  draws shows only once its root page has been visited. The router taking
  the page above as the one below is left for later.
