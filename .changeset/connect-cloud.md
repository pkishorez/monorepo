---
'@kestack/connect-cloud': patch
---

Connect Cloud runs on one Cloudflare Worker. It holds the Cloud API, where each Computer sends its Heartbeat, the Cloud registry of Plugin Packages, and the Connect App. The App is being rebuilt: for now it signs you in and helps you connect your first Computer.

**Breaking**

- The Connect App is being rebuilt from its root, one Actor at a time. For now it is only the Device.
- The Device checks who is signed in on this browser and signs in with Google.
- It shows each Account still signed in on this browser as a card, and says why a sign-in failed.
- Once signed in, it shows your Computers. With none yet, it shows the command that connects one, and waits for it.
- A theme menu and an account menu sit in the Computers bar on a phone and at the foot of the rail on a wider screen: switch accounts, add one, sign out of one or all, and pick a theme, which closes the menu.
- A tab bar runs along the foot of a phone, and becomes a rail on a wider screen. Each Plugin in use has its own tab. An official Plugin on several Computers is one tab. A Local Plugin is one tab per Computer, named with its Computer when two titles clash. The Computers tab, a settings icon, stays at the right end, and each new Plugin's tab is added after the last from the left. With one Plugin, its capsule fills with the current tab, as the Computers circle does, instead of ringing it. The App remembers each Account's last tab on this browser.
- A Plugin's tab shows its page in a frame from the Plugin's own address, at full height. On an iPhone Home Screen app, page titles are no longer blurred under the status bar, and a Plugin's page leaves no gap above the tab bar: the page's shell marks it `data-framed`, and its `--safe-*` variables are 0 there.
- The Computers tab lists each Computer: online or last seen, every Plugin it can run, and each Instance with its Status. From it you enable a Plugin, add a named Instance, stop, start or delete one, rename the Computer or remove it. A change shows at once, and if Connect Cloud refuses it, it is taken back with the reason. Each list of Plugins is a plain list inside the screen's 16px margin, with hairlines that stop at the margin and no card around it. A Plugin you enable slides into its list, and the one it leaves slides out.
- The official Plugins are gone, so the Catalog is empty until a new one ships.
- The settings tab, a settings icon at the right end of the tab bar, now has two tabs at its top: Computers and App. The App remembers which of the two each Account last chose.
- The tab bar and the settings page are web-platform's `TabBar`, `Page` and `Header` blocks.
- Swipe left or right anywhere on the settings tab's content to move between Computers and App. The content follows your finger, and scrolling up and down still works.
- The App tab shows the build of Connect this page runs, by its short commit, and when it was deployed: tap the row for the exact time. When Connect Cloud serves a newer build, it shows that one too.
- The App tab says whether Connect is up to date. When a newer build is waiting, it says so, with a Reload button.
- The App tab lists each Plugin in use with its release: its short package hash, its release line and its `minConnect`. A Local Plugin shows its hash and its Computer. It says that a Plugin's page loads its latest release each time it opens, while the frame around it ships with Connect.
- You will be asked for your Account once more after this release. The Account last signed in now lives in IndexedDB `connect:device`.
- Every database the App keeps is listed in one place. An Account's databases are deleted once it is no longer signed in on this browser.
- The old `connect` database is deleted the first time the App opens.
- The Cloud API now answers under `/rpc`: the Heartbeat at `/rpc/heartbeat` and the App's calls at `/rpc/app`. This puts the App's pages on the Worker's own origin.
- Update `ke-connect`. An older one calls the old `/heartbeat` and reaches nothing.
- The Heartbeat is now v3. A Report carries the Status of every Instance.
- The Heartbeat's answer lists the Computer's Instances, each with its Release's `minConnect`.
- A Release is now a Package in the Cloud registry, not single files under `/releases/`.
- The registry serves `/registry/rpc` and `/registry/packages/<hash>/<file>` from the R2 bucket `connect-packages-<stage>` (`PLUGIN_PACKAGES`).
- The Minimum Connect is now 0.0.7, the first `ke-connect` that reads Packages.

**Minor**

- Connect Cloud keeps Instances per Computer.
- Every Catalog Plugin that is on by default has a `default` Instance on every Computer, unless its User deleted it.
- The App API adds, deletes, stops, starts and lists Instances: `AddInstance`, `DeleteInstance`, `StopInstance`, `StartInstance` and `Instances`. It also lists the `Catalog`.
- These calls refuse a bad name, a name already taken and an unknown Plugin, each with a typed error.
- The Catalog is read from each Plugin's Release Log. Each entry has its `minConnect`, `about` and `mcp`.
- The App API's `List` gives each Computer's Local Plugins, and each `Catalog` entry gives its `title` and what it `uses`.
- The Heartbeat's answer lists every Computer of the User with its Instances. For each Instance it gives what it is about, whether it has an MCP, and its Status. `ke-connect` builds the Directory from this.
- `./app` is the App API's contract, with `APP_PATH`.
- `./server` exports `serveOver`, `serve` and its table `cloudTable`, stored as `connections`.
- `./client` exports `CloudClient`.
- `/rpc/version` returns the commit the Worker runs and `deployedAt`, when it was deployed.
- The App's own build carries the deployed commit, from `CONNECT_COMMIT`, so it matches `/rpc/version`.
- The `Catalog` call gives each Plugin's release `line`. The `CatalogPlugin` schema is now v3.
- In fake mode, a `versions` fake holds the build the page runs and the one Connect Cloud serves. Its controls put out a newer build, finish downloading it, finish a reload, and make the version check slow or unreachable.
- The Heartbeat keeps each Computer's Local Plugins from its v4 Report. The App API's `List` gives each Computer's `locals`, with their name, title, about and hash.
- The `Catalog` call gives each Plugin's `title` and what it `uses`, read from its Package at deploy.
- The Reach API at `/rpc/reach` answers a Plugin's page, from its own origin `[<stage>-]<plugin>[--<computer tag>]-plugin.<zone>`, signed in. It gives where the page's Package is and each Computer it may reach, with a plugin key and the Instances of the Plugins it uses.
- A page of another stage or zone, or any other origin, is refused 403 before the call is read. A call with no page origin is refused `NotAPage`.
- Requests to a Plugin page's host, or under `/plugin-page/` with `ke-connect-page`, are handed to the page server.
- The page server answers each Plugin page on its own origin: the shell at any route, the page's script, styles and shared chunks under `/assets/` (kept a year), `/sw.js`, `/manifest.webmanifest` and `/icon.svg`. The shell is the Plugin's title, Connect's theme and the page runtime; a frame from anywhere but Connect is refused.
- The shell says what's wrong when it can't show a Plugin: opening, signed out, offline, no Computer runs it yet, its Computer can't be reached, or it failed. It lends the Plugin Connect's React, Effect, Kabuki, gesture and Web Platform modules, and its toasts and confirm dialog.
- The service worker keeps the shell and its files, so a page added to the Home Screen opens offline.
- The same Worker serves the Connect App, a Kabuki Start app on the Web Platform.
- The deploy publishes every official Plugin's latest Package to the Cloud registry and writes its `index.json`.
- The deploy deletes every Package that is not a Plugin's latest or previous Release.
- `pnpm dev` runs the App in fake mode.
- `pnpm dev:real` runs the Worker under `alchemy dev`.
- In fake mode, every moment of the Device is a Story. There are five starting points: first visit, sign-in service slow, offline, already signed in, and already signed in with the sign-in service slow.
- The last three start with data another Account left behind. They check that this data is kept until the signed-in Accounts are confirmed, then deleted.
- DevTools plays a Story with a click, an agent with `kabuki_play`, and `pnpm test` plays them all.
- The `accounts` fake has new controls: another tab signs in, a sign-in ends, the tab is shown again, and the sign-in service is slow or unreachable.
- The `accounts` fake remembers nothing while a Story plays.
- A new `databases` fake shows the databases kept. Its LeaveData control leaves an Account's data behind.
- Each pull request gets its own Connect.
- Production Connect deploys only while the repository variable `CONNECT_PROD_DEPLOYS` is `on`, and only once the `ke-connect` it expects is on npm as latest, and installs and runs.

**Patch**

- Signing in, leaving for Google and coming back with Back now works again.
- You can pick an Account while Google is opening.
- Each attempt to add an Account is tied to that Account.
- When R2 cannot read a registry file, the answer is a 503 with the App's CORS headers. Before, it was an error the App could not read.
