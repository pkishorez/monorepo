# A native app may serve the site it installed

Status: replaced by [ADR 0027](0027-a-native-app-carries-its-own-bundle.md); before that, its addresses were replaced by
[ADR 0023](0023-an-app-and-the-pages-it-serves-are-one-site.md). Narrows [ADR 0019](0019-a-native-app-loads-the-live-site.md)
for a native app whose site frames pages on other origins and must open
offline, such as Connect.

ADR 0019 has every shell load the live site, so cookies, updates and
offline all come from the browser. That breaks for a site that frames many
pages on other origins and keeps their data on the phone:

- On iOS a web view runs a service worker only on its App-Bound Domains,
  and only three in all, so at most two framed pages open offline.
- A framed page on another origin loses its IndexedDB and localStorage at
  every launch on iOS.

So such an app installs its site instead of loading it. Its shell sets
`mobile.pages` in `defineShell`: a folder of start pages shipped in the
app. On first launch the start page downloads the site as a bundle
(`@kestack/plugin-local-pages`), checks every file's sha256, and Capacitor
serves it at its own origin (`capacitor://localhost`, `https://localhost`)
with the plugin bridge as before. Each framed page is a bundle too, served
by the app at an origin of its own (`kestack-page://<name>/` on iOS,
`https://<name>.kestack-page.invalid/` on Android), and only the main frame
reaches the bridge. The site updates itself by installing the next bundle;
a deploy still reaches the apps without a store release.

- **Sign-in.** The app's pages are not on the Shared Cookie Domain, so the
  app is a Device and holds a Sign-in token (auth-toolkit's ADR 0026). A
  framed page holds none: it asks its parent page.
- **No App-Bound Domains.** They block custom schemes, so `mobile.pages`
  drops them, and with them every service worker in the app.
- **Navigation.** The top page may go only to its own origin and the hosts
  `mobile.allowNavigation` names; anything else opens outside the app.

An app without `mobile.pages` is unchanged: it loads the live site.

## Considered options

- **Keep the live site and pick which framed pages get a service worker**:
  rejected. Two pages offline is too few.
- **The live site frames pages served by the app**: rejected on iOS, where
  an https page cannot frame a custom scheme.
- **One native web view per framed page**: rejected. The site's dialogs
  and drawers could not draw over a native view.

## Consequences

- The first launch needs the network; every later one opens offline.
- OPFS is the storage that survives on both platforms in a framed page;
  IndexedDB and localStorage are still wiped per launch on iOS.
- An app update restarts from the start pages, which open the installed
  site at once.
