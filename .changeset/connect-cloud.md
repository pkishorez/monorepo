---
'@kestack/connect-cloud': patch
---

Connect Cloud is the part of Connect that lives on one Cloudflare Worker: the Cloud API, where each Computer reports its Heartbeat and the App sets up its Instances, and the Connect App, where a User works in their Plugins and sets up their Computers. It is built for a phone first and keeps working offline.

**Breaking**

- The Connect App is being rebuilt from its root down, one Actor at a time. For now it is the Device alone: it checks who is signed in on this browser, signs in with Google, offers each Account still signed in here as a card, says why a sign-in failed, and shows only the logo once signed in. The rail, Computers, Plugins and Settings below describe the App before the rebuild and return as each Actor is rebuilt. The Account last signed in is now kept in IndexedDB `connect:device`, so it is asked for once more after this release. Every database the App keeps is listed in one place, and an Account's databases are deleted once it is no longer signed in on this browser. The `connect` database the App kept before is deleted on the first open.

- The Cloud API answers under `/rpc`: the Heartbeat at `/rpc/heartbeat` and the App's calls at `/rpc/app`, so the App's pages share the Worker's origin. A `ke-connect` older than this one reaches nothing at the old `/heartbeat`.
- The Heartbeat is v3: a Report carries every Instance's Status, and the answer lists the Computer's Instances, each with its Release's `minConnect`.
- A Release is a Package in the Cloud registry, served at `/registry/rpc` and `/registry/packages/<hash>/<file>` from the R2 bucket `connect-packages-<stage>` (`PLUGIN_PACKAGES`), in place of single files under `/releases/`. Its Minimum Connect is 0.0.7, the first `ke-connect` that reads Packages.

**Minor**

- Connect Cloud keeps Instances per Computer. Every Catalog Plugin enabled by default has its `default` Instance on every Computer unless its User deleted it, and the App API adds, deletes, stops, starts and lists Instances (`AddInstance`, `DeleteInstance`, `StopInstance`, `StartInstance`, `Instances`) and lists the `Catalog`, refusing a bad name, a name taken and an unknown Plugin with typed errors.
- The Catalog is read from each Plugin's Release Log, each entry with its `minConnect`, `about` and `mcp`. The Heartbeat's answer lists every Computer of the User with its Instances, what they are about, whether they have an MCP and their Statuses, from which `ke-connect` builds the Directory.
- `./app` is the App API's contract with `APP_PATH`, `./server` is `serveOver`, `serve` and its table `cloudTable`, stored as `connections`, and `./client` is `CloudClient`. `/rpc/version` tells the commit the Worker runs.
- The same Worker serves the Connect App, a Kabuki Start app on the Web Platform, which signs in first: with no Account active it shows only a Sign-in screen, offering "Continue with Google" and each Account still signed in on this browser, and the Account menu is an avatar at the foot of the rail.
- The App is a rail, a nested panel and a page. The rail lists the Plugins first, each lit while a Computer runs it, then Computers, Settings and the Account; `/` opens the first Plugin in use, or Computers when none is or Connect Cloud is down.
- Computers, at `/computers`, lists each Computer with its Instances, each with its Plugin's icon, a dot only while starting, stopped or failed, and a container icon on Docker. A Computer's page adds an Instance from Plugin tiles, on the Process or the Docker Runner, and an Instance's Status Page says why it failed, shows its log, and stops, starts, restarts and deletes it, saying where its data stays.
- A Plugin no Computer runs has a page of its own: what it is about, and each Computer to add it to in one press as its `default` Instance.
- One PluginHost draws every Plugin's page at `/plugins/<name>`, the path inside it in `?at=`, and the App's own Kabuki tree ends there. An official Plugin's `ui.mjs` and `ui.css` come from the Cloud registry by its Release's hash and run in the App's own page with the App's React, Kabuki and Effect; the App imports no Plugin's code and knows todos, bot, video and code only by name, title and icon.
- The deploy publishes every official Plugin's latest Package to the Cloud registry, writes its `index.json`, and deletes every Package that is not a Plugin's latest or previous Release.
- On a phone the rail and the panel are a drawer under the page that a swipe right opens, and the Thumb Picker walks the rail's entries, each Computer and the Settings sections from the page shown. From 1024px the App has a desktop frame: a sidebar, a list column beside the open item, and `N` for the new thing. Settings is a page per section, `/settings/:section`.
- Everything the App shows is kept on the device in a std-toolkit Replica per Account, read first and refreshed from Connect Cloud. Offline it shows that copy with its age and turns off what needs Connect Cloud, with the reason; while the Auth Worker cannot be reached it opens the Account last signed in on this device.
- The App is a PWA: its service worker keeps the App Shell and the build's assets, so it opens with no network, and never keeps an answer from `/rpc`, `/auth` or `/registry/`.
- Signing an Account out deletes what the App keeps for it on that device, its Plugins' data with it; switching Account, or another Account's Sign-in ending, keeps it.
- In fake mode every moment of the Device is a Story, from five openings: for the first time, while the sign-in service is slow, while offline, already signed in, and already signed in while the sign-in service is slow, the last three with data another Account left here, so they check it is deleted once the Accounts signed in are confirmed and kept until then. DevTools plays one with a click, an agent with `kabuki_play`, and `pnpm test` plays them all. The `accounts` fake gains controls for another tab signing in, a sign-in ending, the tab shown again and a slow or unreachable sign-in service, and remembers nothing while a Story plays. A `databases` fake shows the databases kept, and its LeaveData control leaves an Account's data behind.
- `pnpm dev` is fake mode: the App, the Cloud API and every Computer in one tab, each fake Computer running real Plugin Servers, with DevTools fakes to add a Computer, switch one off, take the phone offline, take Connect Cloud down and end a Sign-in. The same FakeWorld holds the bot, code and video Plugins' own fakes, which every fake Computer's Plugin Servers share: bot's agent (a long reply, a failure, a slow reply), code's harnesses and git, and video's YouTube, Media, Claude and Speech. `pnpm dev:real` runs the Worker under `alchemy dev`.
- Each pull request gets its own Connect, and production Connect deploys only once the `ke-connect` it expects is on npm as latest, installs and runs.
- Local Plugins join the rail: the App asks each Computer's own registry through its tunnel, never Connect Cloud, and draws one at `/plugins/<name>?on=<computer>` in a sandboxed iframe with no network of its own, served the Sandbox API and its own calls relayed to its Instance. A question it asks opens the App's own dialog and a toast shows in the App.
- Trust: the User may trust a Local Plugin on one Computer, from the App alone, with the App API's `Trust`; a Trusted one is drawn in the App's own page as an official one is.
- Fake mode runs notes, habits and board from `apps/connect/plugins/` as Local Plugins on every fake Computer, and `pnpm dev` builds them first.

- An Instance's caption on its Computer's page says its Status Line, and a Ready Instance's dot takes the colour of its line's kind.

**Patch**

- Sign in left for Google and come back to with Back is ready to use again, an Account can be picked while Google opens, and each add is tied to its Account.
- An error from adding an Instance stays until the sheet changes, an Instance's status keeps its size through a restart and its log a fixed height, and a deleted Instance's Status Page goes back to its Computer.
- A shared module that failed to load is loaded again by the next Plugin page, instead of every page failing until the tab reloads.
- A Local Plugin's page loaded for an earlier build is no longer drawn or served once its Computer has a new one: the App waits for the new page.
- A registry file R2 cannot read answers 503 with the App's CORS headers, instead of an error the App cannot read.
