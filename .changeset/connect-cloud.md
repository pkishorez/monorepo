---
'@kestack/connect-cloud': patch
---

Cloud runs on one Cloudflare Worker. It holds the Cloud API, where each Computer sends its Heartbeat, every Plugin's door, and the Hub, Connect's web UI. The Hub is being rebuilt: for now it signs you in, connects your Computers and turns their Plugins on and off.

**Breaking**

- One Worker serves the Hub on `connect.<zone>` and every Plugin's door on `<plugin>-plugin.<zone>`, branching on the host. The page server, `pages/`, its proxy and its DNS record are gone; the wildcard door record is in the main stack. PR and demo stages get one route per Official Plugin.
- Only the Worker knows each Computer's Tunnel. A Plugin door serves its shell and service worker, its `ui.mjs`, `ui.css` and assets forwarded from the online Computer with the newest Version, `GET /computers`, and `/c/<computer>/<rest>`, which checks the caller is you, signed in, from the Plugin's own origin, and that the Computer is yours and the Plugin on there, then signs the forward with the Computer Key and streams it to `/plugins/<plugin>/<rest>` on its Tunnel. No cookie reaches the Computer, and none comes back. Errors are 401, 403, 404, 502 or 503 with a JSON `_tag`.
- A signed-out visit to a Plugin door goes to the Hub to sign in.
- MCP reaches every Plugin through the Worker, with a token. `<plugin>-plugin.<zone>/mcp` is that Plugin's MCP over every Computer it is on; `connect.<zone>/mcp` is one MCP over every Plugin, each tool named `<plugin>__<tool>`; `GET connect.<zone>/mcps` lists each Plugin's MCP URL. Every tool takes a `computer`, the id of one of your Computers, required when the Plugin is on more than one, and a `computers` tool lists them. A call goes to that Computer, signed, as one sessionless POST (MCP `2026-07-28`), and an unknown or offline Computer is a tool error. `/mcps` titles each Plugin as its newest Computer reported it. MCP takes `Authorization: Bearer` with an MCP token, or a Plugin's Credential, which reaches only its own Plugin's MCP, unless it is the official `bot` whose Computer reports `reach: 'all'`, which reaches every Plugin's MCP. It refuses a web page's Origin.
- The Hub's calls `TokenList`, `CreateToken` and `RevokeToken` make, list and revoke MCP tokens. A token is shown once; D1 keeps only its SHA-256, in a new `McpToken` entity of `connections`.
- Each User has a Plugin list in D1, one row per name: its Source, whether it is official, and the Computers it is off on. Official Plugins are always on the list, on by default, and their names are reserved. The Hub's calls are `PluginList`, `AddPlugin`, `RemovePlugin`, `TurnOn`, `TurnOff`, `Stop` and `Start`; their contract moved to `@kestack/connect-protocol/hub`.
- The Heartbeat's report is v8: the Computer's kind, and for each Plugin its Status, Version, title, `reach` and the newer Version it did not take and why. Cloud keeps it with the Tunnel URL (`connections` v10). The Hub's `List` gives each Computer's kind and each Plugin's reported title and update (`Connection` v9), and a Plugin door's `/computers` gives each Computer's kind. Its answer is v6: the Plugins the Computer runs, each with its Source, whether it is on and runs, its Runner and a Credential.
- Cloud keeps no Plugin files. The Upload API, the R2 bucket, the Collection, Reach and the page runtime are removed. The `ownPlugins` table stays, unused.
- `./app` is removed; `./server` is `src/worker`.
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
- Cloud no longer imports the CLI (`@kestack/connect`). The Heartbeat's contract, the page hosts and keys, and the shape of `plugin.json` come from `@kestack/connect-protocol`.
- The Minimum CLI is 0.0.7, the first CLI that reads Versions this way. It is read from `minCli` in the connect package's `package.json`, and the Worker's env is `MIN_CLI`.

**Minor**

- Cloud keeps, per Computer, the Plugins it runs, each with its Runner and whether it runs, and the Plugins its User turned off. A Computer stored before keeps only each Plugin's `default` Instance, and the defaults its User deleted are turned off (`connections` v8).
- These calls refuse an unknown Plugin with `PluginNotFound`, and a Plugin that is off with `PluginOff`. Turning on a Plugin already on changes its Runner.
- The Heartbeat's answer lists every Computer of the User with its Plugins. For each Plugin it gives what it is about, whether it has an MCP, and its Status. The CLI builds the Directory from this.
- `./server` exports `serveOver`, `serve` and its table `cloudTable`, stored as `connections`.
- `./client` exports `CloudClient`.
- `/rpc/version` returns the commit the Worker runs and `deployedAt`, when it was deployed.
- The Hub's own build carries the deployed commit, from `CONNECT_COMMIT`, so it matches `/rpc/version`.
- In fake mode, a `versions` fake holds the build the page runs and the one Cloud serves. Its controls put out a newer build, finish downloading it, finish a reload, and make the version check slow or unreachable.
- The same Worker serves the Hub, a Kabuki Start app on the Web Platform.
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

- A Plugin door forwards `/c/<computer>/rpc/` as `/rpc`, so the kit's own RPC client, which adds a trailing slash, reaches its Computer.
- Signing in, leaving for Google and coming back with Back now works again.
- You can pick an Account while Google is opening.
- Each attempt to add an Account is tied to that Account.
- Cloud holds the Plugin page runtime, which moved here from `@kestack/connect-plugin`, and Reach's contract.
