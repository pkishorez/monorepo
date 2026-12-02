---
'@kestack/connect-cloud': patch
---

Connect Cloud is the part of Connect that lives on one Cloudflare Worker: the Cloud API, where each Computer reports its Heartbeat and the App sets up its Instances, and the Connect App, where a User works in their Plugins and sets up their Computers. It is built for a phone first and keeps working offline.

**Breaking**

- The Cloud API answers under `/rpc`: the Heartbeat at `/rpc/heartbeat` and the App's calls at `/rpc/app`, so the App's pages share the Worker's origin. A `ke-connect` older than this one reaches nothing at the old `/heartbeat`.
- The Heartbeat is v3: a Report carries every Instance's Status, and the answer lists the Computer's Instances, each with its Release's `minConnect`.

**Minor**

- Connect Cloud keeps Instances per Computer. Every Catalog Plugin enabled by default has its `default` Instance on every Computer unless its User deleted it, and the App API adds, deletes, stops, starts and lists Instances (`AddInstance`, `DeleteInstance`, `StopInstance`, `StartInstance`, `Instances`) and lists the `Catalog`, refusing a bad name, a name taken and an unknown Plugin with typed errors.
- The Catalog is read from each Plugin's Release Log, each entry with its `minConnect`, `about` and `mcp`. The Heartbeat's answer lists every Computer of the User with its Instances, what they are about, whether they have an MCP and their Statuses, from which `ke-connect` builds the Directory.
- `./app` is the App API's contract with `APP_PATH`, `./server` is `serveOver`, `serve` and its table `cloudTable`, stored as `connections`, and `./client` is `CloudClient`. `/rpc/version` tells the commit the Worker runs.
- The same Worker serves the Connect App, a Kabuki Start app on the Web Platform, which signs in first: with no Account active it shows only a Sign-in screen, offering "Continue with Google" and each Account still signed in on this browser, and the Account menu is an avatar at the foot of the rail.
- The App is a rail, a nested panel and a page. The rail lists the Plugins first, each lit while a Computer runs it, then Computers, Settings and the Account; `/` opens the first Plugin in use, or Computers when none is or Connect Cloud is down.
- Computers, at `/computers`, lists each Computer with its Instances, each with its Plugin's icon, a dot only while starting, stopped or failed, and a container icon on Docker. A Computer's page adds an Instance from Plugin tiles, on the Process or the Docker Runner, and an Instance's Status Page says why it failed, shows its log, and stops, starts, restarts and deletes it, saying where its data stays.
- A Plugin no Computer runs has a page of its own: what it is about, and each Computer to add it to in one press as its `default` Instance.
- Each Plugin's screens are its own pages under `/plugins/<name>`, mounted from one list, and the App names no Plugin anywhere else. It mounts todos, bot, video and code.
- On a phone the rail and the panel are a drawer under the page that a swipe right opens, and the Thumb Picker walks the rail's entries, each Computer and the Settings sections from the page shown. From 1024px the App has a desktop frame: a sidebar, a list column beside the open item, and `N` for the new thing. Settings is a page per section, `/settings/:section`.
- Everything the App shows is kept on the device in a std-toolkit Replica per Account, read first and refreshed from Connect Cloud. Offline it shows that copy with its age and turns off what needs Connect Cloud, with the reason; while the Auth Worker cannot be reached it opens the Account last signed in on this device.
- The App is a PWA: its service worker keeps the App Shell and the build's assets, so it opens with no network, and never keeps an answer from `/rpc`, `/auth` or `/releases/`.
- Signing an Account out deletes what the App keeps for it on that device, its Plugins' data with it; switching Account, or another Account's Sign-in ending, keeps it.
- `pnpm dev` is fake mode: the App, the Cloud API and every Computer in one tab, each fake Computer running real Plugin Servers, with DevTools fakes to add a Computer, switch one off, take the phone offline, take Connect Cloud down and end a Sign-in. `pnpm dev:real` runs the Worker under `alchemy dev`.
- Each pull request gets its own Connect, and production Connect deploys only once the `ke-connect` it expects is on npm as latest, installs and runs.
- Custom, beside the Plugins in the rail: every Custom Plugin the Account's Computers report, and one at `/custom/<computer>/<plugin>`, its page drawn in a sandboxed iframe with no network of its own, served the Sandbox API and its own calls relayed to its Instance. A question it asks opens the App's own dialog and a toast shows in the App.
- Fake mode runs the Custom Plugins in `apps/connect/custom/` on every fake Computer, and `pnpm dev` builds them first.

**Patch**

- Sign in left for Google and come back to with Back is ready to use again, an Account can be picked while Google opens, and each add is tied to its Account.
- The App draws every class its Plugins' UIs use; its stylesheet scanned none of them before.
- An error from adding an Instance stays until the sheet changes, an Instance's status keeps its size through a restart and its log a fixed height, and a deleted Instance's Status Page goes back to its Computer.
