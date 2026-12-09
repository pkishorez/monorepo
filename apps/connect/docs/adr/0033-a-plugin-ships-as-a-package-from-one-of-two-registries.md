# A Plugin ships as a Package, from one of two registries, and is drawn as its trust allows

> **Status:** replaced by [ADR 0038](./0038-every-plugin-is-in-the-users-collection.md) and [ADR 0039](./0039-a-plugin-ui-is-on-its-own-subdomain.md).

Every Plugin, official or a Computer's own, ships the same way: as a
**Package**, a folder of `plugin.json` and the files it names by sha256,
`server.mjs` and, when it has a page, `ui.mjs`, `ui.css` and `ui.html`.
`connect-plugin build`, from `@kestack/connect-plugin`, builds one from a
Plugin's folder. A Package is named by the sha256 of its `plugin.json`, so
that one hash names every file in it, and every reader checks every file
against the sha256 that names it.

- **Two registries, one contract.** The **Cloud registry** holds the
  official Plugins, for every Computer of the Account: Connect Cloud's R2
  bucket, `packages/<hash>/<file>` and an `index.json` of their Listings. A
  **Computer registry** holds the Plugins one Computer has of its own:
  `registry/<name>/` in its folder. Both answer the same `RegistryApi` at
  `/registry/rpc`, a stream of Listings, and serve each file at
  `/registry/packages/<hash>/<file>`, from `@kestack/connect-registry`.
  Connect Cloud's is public; a Computer's is on its tunnel, behind the Key.
- **A Computer's own Plugins never reach Connect Cloud.** `ke-connect`
  runs each Package in its registry as `<name>/default` and reports none of
  them. The App lists them by asking that Computer's registry directly,
  through its tunnel, and draws one at `/plugins/<name>?on=<computer>`. A
  name an official Plugin has is refused.
- **"From anywhere" is `ke-connect plugin add`.** A Plugin reaches a
  Computer's registry by `ke-connect plugin add <folder|url>` on that
  Computer, which takes a URL of a `plugin.json` as well as a folder, or by
  the Computer API's `AddPlugin`. There is no third registry, and Connect
  Cloud never stores a User's Plugin.
- **The mount follows trust.** PluginHost draws an official Plugin's
  `ui.mjs` in the App's own page: **component mode**. A Computer's own
  Plugin it draws as `ui.html` in a Sandbox, **iframe mode**, until the
  User trusts it; a **Trusted** one is drawn in component mode too. Trust
  is kept in Account Settings, by Computer and Plugin name, and set only in
  the App, with the `Trust` call; nothing a Computer says makes its own
  Plugin Trusted.
- **The App's Kabuki tree ends at PluginHost.** One leaf,
  `/plugins/:plugin?on=&at=`, draws every Plugin. A page in component mode
  runs its own Kabuki Runtime, made by `PluginUi.tree`, routed by the path
  in `?at=`, and handed the Sandbox API, its Instances through
  `PluginLinks`, and the Account's `Store` by `HostProvider`. The App lists
  no Plugin's code: it knows the official Plugins only by name, title and
  icon.
- **One bucket, pruned.** The deploy publishes each official Plugin's latest
  Release, writes `index.json`, and deletes every Package that is not a
  Plugin's latest or previous Release. The bucket is
  `connect-packages-<stage>`, `PluginPackages` in the Stack and
  `PLUGIN_PACKAGES` to the Worker, in place of `connect-releases-<stage>`.

A page in component mode imports React, Kabuki, Effect and the rest of
`SHARED_MODULES` from the App, so there is one copy of each and hooks,
contexts and Effect services work across the line. `connect-plugin build`
leaves each of them out of `ui.mjs`, written as `connect-shared:<module>`;
the App's loader turns each into a `blob:` module that re-exports the App's
own copy, and imports the page from a `blob:` URL too
([cloud/docs/shared-modules.md](../../cloud/docs/shared-modules.md)).

This replaces, in part, [ADR 0001](./0001-in-house-plugins-built-into-the-connect-app.md)
(UIs built into the App), [0014](./0014-a-plugin-server-ships-as-one-file-checked-by-ci.md)
(one file per Release), [0023](./0023-one-folder-per-computer.md) (the
cache), [0024](./0024-the-release-log-describes-the-plugin-and-each-release.md)
(what a Release's hash names), [0027](./0027-a-plugin-ui-is-pages-under-its-name.md)
(one list of Plugin UIs in the App) and
[0032](./0032-a-custom-plugin-runs-in-a-sandbox.md) (the Custom Plugin
folder).

## Considered Options

- **Official Plugins built into the App, as before**: rejected. A Plugin's
  screens changed only with a deploy of the App, the App's build and its
  types grew with every Plugin, and a Computer's own Plugin needed a second
  way to be drawn. One Package and one PluginHost serve both.
- **One registry in Connect Cloud for every Plugin**, a User's too:
  rejected. Connect Cloud would hold code it did not write and learn what
  each Computer runs; a Computer's registry already sits behind its Key.
- **A Computer reports its own Plugins in its Heartbeat**: rejected. The
  App can ask the Computer, and what Connect Cloud never holds it can never
  leak.
- **Every page in a Sandbox, official ones too**: rejected. A page in a
  Sandbox has no storage of its own and no Replica, so official Plugins
  would lose working offline, and each would pay a second copy of React and
  Effect.
- **Trust set on the Computer**, in its registry: rejected. Whoever can
  write the folder could then run code in the App's page, beside every
  Key.
- **An import map for the shared modules**: rejected. One must be in the
  page before any module loads, and Vite names its dev modules per build.
- **One file per Release, as before**: rejected. A page has a script, a
  stylesheet and a document as well as a server, and one hash should name
  them all.

## Consequences

- A Release in a Release Log, and in the Heartbeat's answer, is a Package's
  hash and the base URL of the registry it is read from. `ke-connect` keeps
  each Package once in `~/.cache/kestack/connect/packages/<hash>/`,
  fetched and checked, or snapshot from its own registry, and prunes one
  unused for a day.
- `ke-connect` older than 0.0.7 fetched `/releases/<plugin>/<sha>.mjs`,
  which no longer exists, so Minimum Connect is 0.0.7.
- Adding an official Plugin is its folder, its `releases.json`, a title and
  icon in the App's `hosted` table, and its page in fake mode's list.
  `check:plugins` fails when fake mode cannot draw a Plugin with a page.
- Component-mode pages ship their own `ui.css`, utilities only; Tailwind no
  longer reads the Plugins' folders for the App's build. Fake mode imports
  each page from its source, so it compiles their classes on its own.
- The App's first load grows by every shared module it lends a page whole:
  Effect's modules the App uses only in part are loaded in full
  ([cloud/docs/shared-modules.md](../../cloud/docs/shared-modules.md)).
- A link's `href` in a page is the path inside the Plugin, so opening one in
  a new tab does not land on it; a plain click goes through the router.
- A page's Actors are not in the App's Kabuki DevTools: its Runtime is its
  own.
- The App has no screen yet to add a Plugin to a Computer's registry;
  `AddPlugin` waits for one.
- The rename drops `ReleaseFiles` from the Stack, so its deploy deletes
  `connect-releases-<stage>`. Prod's is not force-destroyed: if it still
  holds files, it has to be emptied by hand.
