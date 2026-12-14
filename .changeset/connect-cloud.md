---
'@kestack/connect-cloud': patch
'@kestack/connect-hub': patch
---

Cloud is one Cloudflare Worker and its D1 database. It serves the Hub, the Heartbeat every Computer sends, every Plugin's door and the MCP Bot uses, and it is the only one that knows how to reach a Computer.

**Breaking**

- One Worker serves the Hub on `connect.<zone>` and every Plugin's door on `<plugin>-plugin.<zone>`, branching on the host; the wildcard DNS record is in the main stack. A PR or demo stage puts its stage after `-plugin`, `<plugin>-plugin-<stage>.<zone>`, so one route, `*-plugin-<stage>.<zone>/*`, serves every Plugin added there. Cloud keeps no Plugin files.
- The Cloud API answers under `/rpc`: the Heartbeat at `/rpc/heartbeat` and the Hub's calls at `/rpc/app`, which refuses a Plugin door's origin with 403, so a Plugin UI cannot act as you through your cookie. Update the CLI: Cloud answers only CLI 0.0.7 or newer, read from `minCli` in the CLI's `package.json` into the Worker's `MIN_CLI`.
- `./app` is removed; `./server` is `src/worker`, exporting `serveOver`, `serve` and `cloudTable`, stored as `connections`. `./client` exports `CloudClient`. Cloud no longer imports the CLI: what they share is in `@kestack/connect-protocol`.
- You will be asked for your Account once more. The Account last signed in lives in IndexedDB `connect:device`, and the old `connect` database is deleted.

**The Worker**

- The Heartbeat (report v8, answer v6) carries the Computer's kind, its Tunnel URL and Computer Key, and each Plugin's Status, Version, title, `reach` and any update not taken, kept with the Computer (`connections` v10). Its answer is the Plugins the Computer runs, each with its Source, whether it is on and runs, its Runner and a Credential signed with the Computer Key for ten minutes.
- Each User has a Plugin list, one D1 row per name: its Source, whether it is official (only Connect's own `bot`, worked out from its Source), and the Computers it is off on. A new account starts with no apps: a Plugin is on the list only once you add it, Todos too, as `github.com/pkishorez/monorepo#todos`. The Hub's calls are `PluginList`, `AddPlugin`, `RemovePlugin`, `TurnOn`, `TurnOff`, `Stop` and `Start`, refusing an unknown Plugin with `PluginNotFound` and one that is off with `PluginOff`.
- A Plugin door serves its shell and service worker, its `ui.mjs`, `ui.css` and assets from the online Computer with the newest Version, `GET /computers`, `GET /connect/computers` (`{ account, computers, ui }`: the account signed in, the same Computers, each with the Version it runs, and the Version it serves the UI of), the Tidy page at `/connect/tidy` (no sign-in needed, framed only by its Hub, it hands the Hub's Plan to the Plugin's own `tidy`), and `/c/<computer>/<rest>`: only for you, signed in, from the Plugin's own origin, to a Computer of yours the Plugin is on. It signs the forward with the Computer Key and streams it to `/plugins/<plugin>/<rest>` on its Tunnel; no cookie goes either way. Errors are 401, 403, 404, 502 or 503 with a JSON `_tag`. Signed out, it sends you to the Hub, which brings you back only to a door of its own zone and stage. Its service worker keeps the shell and UI files from the moment it installs, serves them when the network fails or the door answers 5xx, so a Plugin opens offline from its last copy instead of a 503, and the kept UI files on 401; any navigation it cannot fetch opens the kept page, and it never keeps `/connect/*`.
- A Plugin's page reloads itself, inside the Hub or on its own, once its door serves the UI of another Version: `/connect/computers` names it in `ui` and each UI file in `x-connect-version`. It fetches the new UI first, reloads at most once per Version in a tab, and never offline. The shell marks the page's root with what it loaded and how its update stands, for the About screen.
- Each app installs on its own from its own address: the door serves `/connect/manifest.webmanifest` (standalone at `/`, in the Hub's colours, titled as its Computers title it) and icons it draws from the Plugin's name, as SVG and as 192, 512, maskable 512 and Apple 180 PNGs, all without sign-in. Its page carries the manifest link and the Home Screen tags.
- `connect.<zone>/mcp` is one MCP over every Plugin, each tool named `<plugin>__<tool>` with a `computer` argument, and a `computers` tool. It takes only a Plugin's Credential: Connect's own `bot` sees every Plugin, any other only itself. MCP tokens, each Plugin's own `/mcp` and `/mcps` are gone, so an agent outside Connect cannot use your apps.
- `/rpc/version` returns the commit the Worker runs and when it was deployed.

**The Hub**

- One Kabuki tree in `src/hub/`, on the Web Platform's `TabBar`, `Page`, `Header` and `IFrame`. It signs you in with Google, shows each Account still signed in on this browser, and says why a sign-in failed.
- Tabs along the foot of a phone, a rail on a wider screen: Computers, one tab per app, and Settings. It remembers each Account's last tab across reloads.
- Computers groups **By app**, the default, or **By Computer**, and remembers the choice for each Account in its Listing, offline too. By app: each app on the list with its glyph, **Open**, which opens the app's own page in a new tab, where it installs on its own, and each Computer it is on with its dot and status, or that no Computer has it on. By Computer: each Computer, online or when last seen, and its kind; under it, each app with its Status, a held update and why, and Stop or Start. Rename or remove a Computer from its menu. With none yet, it shows the command that connects one; with no apps yet, either grouping says to add one with `ke-connect add`.
- Each app turned on somewhere has a tab: its page in a frame from its door, kept open while you switch tabs, or, when no Computer runs it, where it is and why. A dot shows a failed or offline app.
- Settings: Apps, each on or off per Computer, add one by its GitHub address, remove one; Account, switch or add Accounts and sign out; Device, the theme, the build and where a newer one is, what Connect keeps on this device (the browser's estimate, then who is signed in, the app pages opened and each account's Listing, with sizes), whether the browser keeps it for good with a button to ask, a row per app that opens its About screen at `<door>/?about`, and "Clear Connect's data on this device", which, after a confirm step, deletes every Listing here and reloads; each app clears its own data from its About screen.
- A change shows as pending until Cloud answers, and a refusal shows its reason, to retry or dismiss. When Cloud stops answering, the last answer stays under a banner.
- The Hub keeps each account's Listing, its Computers, their apps, its last tab and how its Computers tab is grouped, in IndexedDB `connect:replica`, so a reload offline shows the last one under "This browser is offline.". It asks Cloud for it as that account only, with `expect-user`, and only while the account is verified and the browser online. Once an account is no longer signed in here, its Listing is deleted.
- The Hub remembers which Plugin doors each account opened, in `connect:doors`, and tells them what to forget through their Tidy page: the Computers an account keeps a Plugin on, from a fresh Listing only, and the accounts still signed in, naming only those that opened that door. Offline, nothing is deleted and no Plan is sent; owed Plans go once a door answers.
- The Hub reloads into a new build as soon as its service worker has it, with no prompt or button, at most once per build in a tab: if the new build never takes over, the page keeps running.
- Inside Connect's iOS and Android apps (`@kestack/connect-shell`), the Hub signs in through the system's sheet, which comes back on `app.kishore.connect`, and says when the app is older than its `minBuild`.
- A Plugin's page follows the Hub's theme, through the `kui-theme` cookie the zone shares, and on an iPhone Home Screen leaves no gap above the tab bar.

**Patch**

- `pnpm dev` runs the Hub on fakes, every moment of it a Story that DevTools, an agent with `kabuki_play` and `pnpm test` can play; `pnpm dev:real` runs the Worker under `alchemy dev`.
- Each pull request gets its own Connect. Production deploys only while `CONNECT_PROD_DEPLOYS` is `on`, and only once the CLI it expects is on npm as latest.
- An app's tab opens its page while its Computers are offline, so it shows what it kept on this device.
- An app's page that kept a copy of its UI naming no Version, as one kept while its Computer had not said its Version yet, fetches the served one and reloads into it once, instead of running the old copy for good.
- The Hub ships its icons, the Connect mark on a dark tile, so Android's Chrome offers to install it.
- The Hub tells each app's frame the room its edges must keep clear of the screen, so an app no longer leaves the home indicator's room above the tab bar.
- Inside Connect's apps, the Hub answers an app's frame on the Phone line: taps, notifications while Connect is in the background, and downloads the phone keeps even with Connect closed, each kept to that app and Account. Tapping a "Ready offline" notification opens that app.
- The door signs File links, `POST /connect/link` from an app's own origin, signed in, and serves them at `GET|HEAD /connect/file/<token>` with every check a cookie request gets, Range included.
- A link another app on the phone shares opens "Open in…" with the apps that take links, last used first, or goes straight to the only one; it waits until an app has it. The report and `connections` (v11) carry `takesLinks`.
- Choosing a tab ticks and turning an app on or off taps on a phone; a refusal is felt.
- Every app on your list opens offline on this device, even one you have not opened yet: Connect has each app's code kept in the background, and again when it updates. Settings shows "Opens offline" on each. An app keeps its code itself, whole, at its own address, so a dropped line can't mix two Versions, and the iOS app's limit of three service workers no longer matters (ADR 0055).
- Settings says "Up to date" after a deploy that changed only Cloud. It compared commits, so it showed "Downloading the newest build…" for good with nothing to download. `/rpc/version` now also gives `build`, the app it serves.
- With Settings open, a newer build starts downloading as soon as Cloud has it. It waited until the app was next opened, or up to an hour.
- An app's tab keeps Connect's logo, busy, until the app has drawn, where the loader used to leave a blank page behind. One that draws at once, as a page kept on this device does, just fades in. A page that can't start says so, with "Try again", and tries again by itself once its app runs (ADR 0054).
- An open app stays open while it restarts, fails or is stopped. It used to close and lose your place. The Hub draws nothing under it: the line under the app's own title says what is wrong.
- An app that can't open yet says why in one message, with one button, at the place the app's own messages show, so nothing moves as it opens.
- An app turned on from Settings fills its tab. Its page was measured while out of sight, so it kept the notch's room a second time.
- Settings: Apps, Account and Device each scroll on their own under tabs that stay put. A short one no longer scrolls into blank space because another is long.
- Connect asks Cloud far less, so it costs far less to run. An open app or the Hub asks once, then hears each Computer on a line that stays open, at `/c/<computer>/live` and `/rpc/live/<computer>`. A Status or a Computer going away shows as it happens (ADR 0058).
- A change in the Hub reaches its Computers at once: Cloud asks them to report, at `/plugins/connect/report`.
- A Computer counts as online for 11 minutes after its last Heartbeat. An app's UI and its tools come from the next Computer when the newest does not answer.
- `HubApi` has `Listing`, the Computers and the Plugin list in one call.
- On a deployed stage, Cloud checks sign-ins over a service binding to the Auth Worker.
- An app's page opened at its own address, outside the Hub, says it is opening, or why it can't open with Try again. It used to stay blank when no Computer was online.
- On a phone the Hub hides its tab bar while an app says it needs the whole screen, and shows it again when the app is done, reloads, or another tab is picked.
