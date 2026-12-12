# @kestack/connect-cloud

## 0.0.1

### Patch Changes

- [#159](https://github.com/pkishorez/monorepo/pull/159) [`9c8a515`](https://github.com/pkishorez/monorepo/commit/9c8a5152a46b88489f880dac1911353a665415c8) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Cloud refuses the Hub's calls (`/rpc/app`) from a Plugin UI's origin, with 403. A Plugin UI could otherwise act as the User through their cookie. A Plugin UI still reaches Cloud through its one call, at `/rpc/reach`.

- [#130](https://github.com/pkishorez/monorepo/pull/130) [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1) Thanks [@pkishorez](https://github.com/pkishorez)! - Cloud runs on one Cloudflare Worker. It holds the Cloud API, where each Computer sends its Heartbeat, every Official Plugin's Versions, and the Hub, Connect's web UI. The Hub is being rebuilt: for now it signs you in, connects your Computers and turns their Plugins on and off.

  **Breaking**

  - The Hub, once the Connect App, is being rebuilt from its root, one Actor at a time. For now it is only the Device.
  - The Device checks who is signed in on this browser and signs in with Google.
  - It shows each Account still signed in on this browser as a card, and says why a sign-in failed.
  - Once signed in, it shows your Computers. With none yet, it shows the command that connects one, and waits for it.
  - A theme menu and an account menu sit in the Computers bar on a phone and at the foot of the rail on a wider screen: switch accounts, add one, sign out of one or all, and pick a theme, which closes the menu.
  - A tab bar runs along the foot of a phone, and becomes a rail on a wider screen. Each Plugin in use has its own tab. An official Plugin on several Computers is one tab. The Computers tab, a settings icon, stays at the right end, and each new Plugin's tab is added after the last from the left. With one Plugin, its capsule fills with the current tab, as the Computers circle does, instead of ringing it. The Hub remembers each Account's last tab on this browser.
  - A Plugin's tab shows its page in a frame from the Plugin's own address, at full height. On an iPhone Home Screen app, page titles are no longer blurred under the status bar, and a Plugin's page leaves no gap above the tab bar: the page's shell marks it `data-framed`, and its `--safe-*` variables are 0 there.
  - The Computers tab lists each Computer: online or last seen, and every Plugin it can run, each on with its Status or off. A Plugin runs at most once on a Computer. From it you turn a Plugin on or off, stop, start or restart it, pick its Runner, rename the Computer or remove it. A change shows at once, and if Cloud refuses it, it is taken back with the reason. Each list of Plugins is a plain list inside the screen's 16px margin, with hairlines that stop at the margin and no card around it. A Plugin you turn on slides into its list, and the one it leaves slides out.
  - The official Plugins of before are gone. Todos is the only Official Plugin for now.
  - The settings tab, a settings icon at the right end of the tab bar, now has two tabs at its top: Computers and Hub. The Hub remembers which of the two each Account last chose. A tab remembered as App opens the first Plugin instead.
  - The tab bar and the settings page are web-platform's `TabBar`, `Page` and `Header` blocks.
  - Swipe left or right anywhere on the settings tab's content to move between Computers and Hub. The content follows your finger, and scrolling up and down still works.
  - The Hub tab shows the build of Connect this page runs, by its short commit, and when it was deployed: tap the row for the exact time. When Cloud serves a newer build, it shows that one too.
  - The Hub tab says whether Connect is up to date. When a newer build is waiting, it says so, with a Reload button.
  - The Hub tab lists each Plugin in use with its Version: its short hash, its line and the Minimum CLI it needs. It says that a Plugin UI loads its latest Version each time it opens, while the frame around it ships with Connect.
  - You will be asked for your Account once more after this release. The Account last signed in now lives in IndexedDB `connect:device`.
  - Every database the Hub keeps is listed in one place. An Account's databases are deleted once it is no longer signed in on this browser.
  - The old `connect` database is deleted the first time the Hub opens.
  - The Cloud API now answers under `/rpc`: the Heartbeat at `/rpc/heartbeat` and the Hub's calls at `/rpc/app`. This puts the Hub on the Worker's own origin.
  - Update the CLI. An older one calls the old `/heartbeat` and reaches nothing.
  - The Heartbeat is now v6. It carries one Status per Plugin; an older one's Statuses keep only each Plugin's `default`. Its Local Plugins are dropped.
  - The Heartbeat's answer is now v4. It lists the Plugins the Computer runs, each with its Runner, whether it runs, and its Version with the Minimum CLI it needs.
  - A Version is served by Cloud as `plugin.json` and the files it names, not single files under `/releases/`.
  - Cloud serves `/registry/packages/<hash>/<file>` from the R2 bucket `connect-packages-<stage>` (`PLUGIN_PACKAGES`), which keeps its name.
  - The Minimum CLI is 0.0.7, the first CLI that reads Versions this way. It is read from `minCli` in the connect package's `package.json`, and the Worker's env is `MIN_CLI`.

  **Minor**

  - Cloud keeps, per Computer, the Plugins it runs, each with its Runner and whether it runs, and the Plugins its User turned off. A Computer stored before keeps only each Plugin's `default` Instance, and the defaults its User deleted are turned off (`connections` v8).
  - Every Plugin of the Collection that is on by default is on every Computer, unless its User turned it off there.
  - The Hub's calls turn a Plugin on, with a Runner, and off, stop and start it, and list a Computer's Plugins: `TurnOn`, `TurnOff`, `Stop`, `Start` and `Plugins`. They also list the `Collection`.
  - Each User has a Collection: the Official Plugins, and Yours, the ones they Uploaded. Yours are private, kept per User in the new `ownPlugins` table with their latest and previous Version, and their files in the same bucket under `own/<owner tag>/`.
  - The Upload API at `/rpc/upload`, which only the CLI calls, with no Origin and its version header, holds `Upload`, `Yours` and `Delete`. Its contract is the CLI's `@kestack/connect/upload`.
  - `Upload` takes a built Plugin's files and `force`, and keeps it as the newest Version of one of Yours: `{ name, id, hash, owner, fresh }`. It is refused `UploadRefused` with why when the files are not a Plugin or weigh more than 10 MB, the name can't name a Plugin UI or is longer than 51 characters, it is an Official Plugin's, or its `tables.json` breaks a table an earlier Version stored, naming the table, entity and change.
  - Cloud diffs each table against every snapshot any Version of that Plugin stored, kept even after it is deleted, with std-toolkit's snapshot diff. A forced Upload that breaks is kept `fresh`, its snapshots starting the list afresh, and the Heartbeat says so in its Version. A Version with no `tables.json` has no tables to check.
  - `Yours` lists them, each with its id, title, about, hash, owner tag, whether it is fresh and when it was Uploaded. `Delete` deletes one by name or id: it stops on every Computer and its files go, but its data stays on each Computer. The Hub deletes one with the `./app` `Delete`, refused `PluginNotFound` when it isn't Yours.
  - Each of Yours is on by default on every Computer, at its latest Version, by its Plugin id, `<name>--<owner tag>`, and turned off per Computer like an Official Plugin. An Official Plugin of the same name is a second Plugin with its own data. The CLI reads its files at `/own/<owner tag>/registry/packages/<hash>/<file>`.
  - A Plugin UI of Yours is at `[<stage>-]<plugin>--<owner tag>-plugin.<zone>`. The page server serves it, `/rpc/reach` answers it only for its owner, and it may not make the Hub's calls.
  - The Hub's Computers tab lists the Collection in two groups, Official and Yours, to turn on per Computer, and Yours on their own with Delete, after a confirm. One of Yours in use gets a tab like an Official Plugin.
  - In fake mode, the `computers` fake's `GiveYours` control Uploads a Plugin of your own, and Stories list, turn off and delete it.
  - These calls refuse an unknown Plugin with `PluginNotFound`, and a Plugin that is off with `PluginOff`. Turning on a Plugin already on changes its Runner.
  - The Catalog is read from each Plugin's Version Log, `versions.json`. Each entry has its `minCli`, `about` and `mcp`.
  - Each `Collection` entry gives its `title`, what it `uses` and its `owner` tag, none for an Official Plugin.
  - The Heartbeat's answer lists every Computer of the User with its Plugins. For each Plugin it gives what it is about, whether it has an MCP, and its Status. The CLI builds the Directory from this.
  - `./app` is the contract of the Hub's calls, with `APP_PATH`. `Connection` is v7, with `plugins`, and `CollectionPlugin`, stored as `CatalogPlugin`, is v5, with `minCli` and `owner`. The stored `OwnPlugin` is v2, with each Version's `fresh` and every table snapshot seen.
  - `./server` exports `serveOver`, `serve` and its table `cloudTable`, stored as `connections`.
  - `./client` exports `CloudClient`.
  - `/rpc/version` returns the commit the Worker runs and `deployedAt`, when it was deployed.
  - The Hub's own build carries the deployed commit, from `CONNECT_COMMIT`, so it matches `/rpc/version`.
  - The `Collection` call gives each Plugin's Version `line`.
  - In fake mode, a `versions` fake holds the build the page runs and the one Cloud serves. Its controls put out a newer build, finish downloading it, finish a reload, and make the version check slow or unreachable.
  - The `Collection` call gives each Official Plugin's `title` and what it `uses`, read from its Version at deploy.
  - The Cloud API at `/rpc/reach` answers a Plugin UI, from its own origin `[<stage>-]<plugin>-plugin.<zone>`, signed in. A host with anything but an owner tag in it is no Plugin UI. It gives where the Plugin's Version is and each Computer it may reach, with a plugin key and the Plugins it uses there.
  - A page of another stage or zone, or any other origin, is refused 403 before the call is read. A call with no page origin is refused `NotAPage`.
  - Requests to a Plugin UI's host, or under `/plugin-page/` with `ke-connect-page`, are handed to the page server.
  - The page server answers each Plugin UI on its own origin: the shell at any route, the page's script, styles and shared chunks under `/assets/` (kept a year), `/sw.js`, `/manifest.webmanifest` and `/icon.svg`. The shell is the Plugin's title, Connect's theme and the page runtime; a frame from anywhere but Connect is refused.
  - The shell says what's wrong when it can't show a Plugin: opening, signed out, offline, no Computer runs it yet, its Computer can't be reached, or it failed. It lends the Plugin Connect's React, Effect, Kabuki, gesture and Web Platform modules, and its toasts and confirm dialog.
  - The service worker keeps the shell and its files, so a page added to the Home Screen opens offline.
  - The same Worker serves the Hub, a Kabuki Start app on the Web Platform.
  - The deploy publishes every Official Plugin's latest Version to R2.
  - The deploy deletes every Version that is not a Plugin's latest or previous.
  - `pnpm dev` runs the Hub in fake mode.
  - `pnpm dev:real` runs the Worker under `alchemy dev`.
  - In fake mode, every moment of the Device is a Story. There are five starting points: first visit, sign-in service slow, offline, already signed in, and already signed in with the sign-in service slow.
  - The last three start with data another Account left behind. They check that this data is kept until the signed-in Accounts are confirmed, then deleted.
  - DevTools plays a Story with a click, an agent with `kabuki_play`, and `pnpm test` plays them all.
  - The `accounts` fake has new controls: another tab signs in, a sign-in ends, the tab is shown again, and the sign-in service is slow or unreachable.
  - The `accounts` fake remembers nothing while a Story plays.
  - A new `databases` fake shows the databases kept. Its LeaveData control leaves an Account's data behind.
  - Each pull request gets its own Connect.
  - Production Connect deploys only while the repository variable `CONNECT_PROD_DEPLOYS` is `on`, and only once the CLI it expects is on npm as latest, and installs and runs.

  **Patch**

  - Signing in, leaving for Google and coming back with Back now works again.
  - You can pick an Account while Google is opening.
  - Each attempt to add an Account is tied to that Account.
  - When R2 cannot read a Version's file, the answer is a 503 with the Hub's CORS headers. Before, it was an error the Hub could not read.

- [#159](https://github.com/pkishorez/monorepo/pull/159) [`79c91a8`](https://github.com/pkishorez/monorepo/commit/79c91a8942933968a8fa7f9599ecd9b41414716c) Thanks [@kishorenuma](https://github.com/kishorenuma)! - The theme has its own subpaths, and every page and frame on a site follows one pick.

  - `@kestack/web-platform/theme` holds `createTheme` for a React app. `@kestack/web-platform/theme/script` holds `themeScript`, the same theme for any page with no React, such as one a Worker writes.
  - The head script now keeps the theme for the page's whole life. It reads the pick from the cookie and follows picks made in other tabs and apps on the site. Inside a frame, it follows the parent page's theme from any origin and passes every change on to its own frames.
  - The pick is always kept in the `kui-theme` cookie, on the site's own domain, which is found automatically. Connect now shares it with the other apps.

  **Breaking**

  - `createTheme` moves from `ui/foundations` to `theme`, and takes only `defaultTheme`. Drop `cookie` and `cookieDomain`.
  - `schemeOf` stays in `ui/foundations`.

- Updated dependencies [[`4c3359c`](https://github.com/pkishorez/monorepo/commit/4c3359ce3639c6672e1016711875301fd269555f), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1), [`2c5882e`](https://github.com/pkishorez/monorepo/commit/2c5882e4ea195c5078a37b23d11893d3389550b9), [`88e5b16`](https://github.com/pkishorez/monorepo/commit/88e5b16685ccb2024675724e013cf73d568569c2), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1), [`efe2093`](https://github.com/pkishorez/monorepo/commit/efe209305d39924cdf7acc9e2e762b59ca007dbe), [`fd9250c`](https://github.com/pkishorez/monorepo/commit/fd9250cad94c265f6fbec27e3df3f92e614571cf), [`c6b681c`](https://github.com/pkishorez/monorepo/commit/c6b681cb3a42c21e4065932385fc494496a7eb45), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1), [`5e4327d`](https://github.com/pkishorez/monorepo/commit/5e4327d23d602474dc689e2200c61ba6d81f1bba), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1), [`d247923`](https://github.com/pkishorez/monorepo/commit/d24792365389f23988fae1658ea3d719fef87f5c), [`232dc20`](https://github.com/pkishorez/monorepo/commit/232dc20f92a0dc91ed51c498f241b68f84526790), [`b4300b5`](https://github.com/pkishorez/monorepo/commit/b4300b5580fecfbb74f34c11d01f75c22dfa14e9), [`9e87206`](https://github.com/pkishorez/monorepo/commit/9e872062be186783f13fcba18800d6e3600814af), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1), [`35b3265`](https://github.com/pkishorez/monorepo/commit/35b32658a6d6cdb8bf9855cc639d9c0d69d47c42), [`7f748ad`](https://github.com/pkishorez/monorepo/commit/7f748ad9376365c22ba5146b2a8c4f11aa45bfa4), [`7d24537`](https://github.com/pkishorez/monorepo/commit/7d2453794c6156501daca47fa1b794dabb8cea3a), [`5648389`](https://github.com/pkishorez/monorepo/commit/564838942759923eb0d3bce3738b5c578ad43dc5), [`2b60c11`](https://github.com/pkishorez/monorepo/commit/2b60c11e1a5ee00630532f477b1ae0585922616e), [`e2b164c`](https://github.com/pkishorez/monorepo/commit/e2b164c318b3134a223a396e786bda14bffdefe2), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1), [`e2b164c`](https://github.com/pkishorez/monorepo/commit/e2b164c318b3134a223a396e786bda14bffdefe2), [`268ef59`](https://github.com/pkishorez/monorepo/commit/268ef59c3fdaed1a40d73e8f39b05b226392c9ee), [`ca372b0`](https://github.com/pkishorez/monorepo/commit/ca372b0c216e326de8de2e217405bbb81b63875d), [`a7b22ee`](https://github.com/pkishorez/monorepo/commit/a7b22eecf0ce3cc4be2677ff71efb8b75f6606de), [`3ea3c49`](https://github.com/pkishorez/monorepo/commit/3ea3c49293c4259f7f3bc1a5838bae77c1741cf3), [`eb4b4c2`](https://github.com/pkishorez/monorepo/commit/eb4b4c232008ae8c6b4273750190092872b4a6dc), [`79c91a8`](https://github.com/pkishorez/monorepo/commit/79c91a8942933968a8fa7f9599ecd9b41414716c), [`ec11b6b`](https://github.com/pkishorez/monorepo/commit/ec11b6b796b52cecdb0cad4f59fa215498bace89), [`df68597`](https://github.com/pkishorez/monorepo/commit/df68597356be71dff36d2da4b429018d577327a4), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1)]:
  - @kestack/ai-toolkit@0.0.7
  - @kestack/auth-toolkit@0.0.7
  - @kestack/connect-plugin@0.0.7
  - @kestack/connect@0.0.7
  - @kestack/connect-plugin-todos@0.0.1
  - @kestack/devtools-kabuki@0.0.17
  - @kestack/kabuki@0.0.6
  - @kestack/web-platform@0.0.7
  - @kestack/rpc-toolkit@0.0.7
  - @kestack/std-toolkit@0.0.7
  - @kestack/use-gesture@0.0.3
