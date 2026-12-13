---
'@kestack/connect-plugin': patch
---

`@kestack/connect-plugin` is new: the kit a Connect Plugin is built with. A Plugin is its actions, its tables and a UI, in three doors, `.`, `./server` and `./ui`. `ke-connect build` and `ke-connect check` build and check a Plugin made with it.

**`.`**

- `Action.make(name, { about, input, output, error, for, changes, confirm })` declares one action. `for` is `rpc` (the UI), `mcp` (agents) or `both`, the default; an action agents can call must say what it does in `about`, checked by its type. `changes` marks it as not read-only, and `confirm` as one Bot asks you about first. `Action.stream` declares a stream, for the UI only.
- `Plugin.define({ name, title, about, minCli, tables, actions, reach })` declares the Plugin, with its RpcGroup, from its `rpc` and `both` actions and every stream, and its Toolkit, from its `mcp` and `both` actions. `minCli` is the oldest CLI it runs on.

**`./server`**

- `Plugin.server(definition, { layer, handlers })` takes one typed handler for every action; a missing or mistyped one is a type error. A handler may use the kit's services, the declared tables and what its `layer` gives. The layer is built once at start and closed at stop.
- `Plugin.table` opens a declared table and refuses any other. `Plugin.files` writes, reads, lists and removes the Plugin's Files in its data folder, each with a `/c/<computer>/files/<path>` url. `Plugin.status` sets its Status line. `Plugin.caller` says who called.
- `Plugin.apps` gives Connect's own `bot` the address of the one MCP over every Plugin, with a fresh Credential.
- `Plugin.test(definition, server)` runs a Plugin server in memory and gives the client its UI uses, each tool as an agent calls it, its MCP as a web handler, and the lines and Files it wrote.
- Under the CLI, a Plugin server answers its actions over RPC on `/rpc` and its tools over MCP on `/mcp`, the sessionless MCP `2026-07-28` and the 2025 revisions alike, behind its token. It fails to start with `PluginCannotRun`, its `why` shown as its Status.
- A Plugin's server is `src/server.ts`, or `src/server/index.ts` once it grows; its UI is `src/ui/index.tsx` and its icon `src/assets/icon.svg`.

**`./ui`**

- `Plugin.ui(definition, View, { shows, replicas, layer })` mounts the Plugin's Kabuki tree once per account, with its own services in `layer`, which may use what the kit gives, such as `Files`. The page bundles its own React. It opens on the account the last fresh `/connect/computers` answered, kept on this device, so a page opened offline shows what it kept; another account remounts the tree on that account's own Store. Importing the bundle does nothing until `mount`.
- What a page keeps on its origin is one tree, all disposable caches: `connect-plugin:device` (the last account), then per account `connect-plugin:account:<a>:replica` (its Replicas' Store) and per Computer the private folder `connect-plugin/account/<a>/computer/<c>/` (the `Files` it keeps). The old `connect-plugin` database, which mixed every account, is deleted. A browser that cannot keep it keeps it in memory.
- `Plugin.replica(definition, { rows: { from: watch } })` keeps each Computer's rows on this device, from a stream that answers the whole list, with the rows' schema derived from its output. It fetches only while that Computer is online. `Plugin.mutation(replica, action, { into, optimistic, answer })` makes an action an optimistic write: its answer is kept as rows put or removed, and a failure rolls it back.
- The kit's own Replica, `connect`, keeps the Computers that run the Plugin and the one last picked, so a page opened offline lists the last Computers.
- Each fresh answer prunes the Instances and Files of Computers it no longer lists. `tidy(plan)`, which the Tidy page runs, keeps only the accounts (`Accounts { keep }`) or the Computers of an account (`Computers { account, keep }`) a Plan names. Nothing is deleted while offline.
- `Plugin.client(definition).on(computer)` calls one Computer, with each action's own error.
- `Plugin.appUrl(name, params)` gives the address of another Plugin's page on the same stage, such as `library-plugin.<zone>/?add=…`, for a link you follow.
- `Transport` is how the UI reaches Connect: `Transports.real` asks `/connect/computers` and calls `/c/<computer>/rpc` on its own origin with its cookie; `Transports.fake` runs over the protocols, Computers or Sessions a test or Story gives. `Plugin.layer({ transport, replicas, store })` gives an App the kit in memory, for tests and Stories; the same `store` given twice opens it again, as a reload does.
- Every app gets its page from the kit: its title, one line under it that names the Computer or says what is wrong there, and a drawer with every Computer, its reason and Reload. `Plugin.ui` takes `shows: 'one'` or `'all'`, and the App gets its Computers as `Plugin.One` or `Plugin.All` Props, each with `reachable` and `trouble`.
- Nothing moves when a Computer or this phone goes offline. A saved copy stays, read-only; with nothing saved, one message says why at a fixed place. `NotSaved` says on an item that its Computer did not take a change, with Try again.
- `PageShell` lays out an App in its page: `end` for its own buttons, `inner` for a page opened from another, and `dock`. `PageStack` lays an App's pages over each other, so a swipe to the right goes back and the page below keeps its place. `fakeConnect` gives Stories every way Connect and its Computers go wrong.
- The drawer's second tab is About, with no code in the Plugin: the Version the page runs and whether it is up to date or updating, what this device keeps per Computer and for other accounts, whether the browser may clear it, with a button to ask it not to, and "Clear saved data…", which clears every account's copy here and reloads. `?about` opens it.
- `Device.usage` measures what the tree keeps: each account's rows and Files per Computer, read without creating a database that is missing.
- A page that can't learn its account says why: the door's answer, or that the door can't be reached.
- A page's copies on this device now outlive an iOS relaunch. On iOS, an app's frame loses its IndexedDB at every launch, so the device record and each account's Replicas are now SQLite files in OPFS, in one pool named `connect-plugin`: `connect-plugin:device` and `connect-plugin:account:<a>:replica/…`. On first open, the old IndexedDB databases `connect-plugin` and `connect-plugin:*` are deleted, and their data is fetched again. A browser without OPFS, Workers or Web Locks keeps it all in memory. About counts the bytes of each file and the rows of each Replica. `FilesAt` is now `{ directory }` only. Each Plugin's `ui.mjs` grows by about 2.5MB, since it carries SQLite and its worker.
- A page in the Hub's frame takes its safe areas from the Hub, so its composer sits right above the Hub's tab bar, without the home indicator's room iOS adds inside a frame.
- `Plugin.define` takes `takesLinks: true` for a Plugin that takes links shared from other apps on the phone.
- `Files.at(computer)` keeps a file by key: `keep({ key, title, path })`, `kept`, `get` and `drop`. In a browser it streams into OPFS; inside Connect's apps the phone downloads it and the page moves it into OPFS in 2 MB pieces, resuming after a kill. `FilesAt` keeps `directory`.
- `Phone` gives `feel`, `notify`, the shared `links` and `took` inside Connect's apps, and does nothing elsewhere; `fakePhone` and `Plugin.layer` give a fake. The drawer snaps, and picking a Computer ticks.
- Once the Computer has answered a change, a failure to keep the answer on this device is only logged. It used to show the change as failed, though the Computer had made it.
- A file the phone downloaded is now kept whole. Handing a piece to the writer emptied it, so the page thought the file ended after the first 2 MB and kept nothing.
- A page follows each Computer on a line that stays open instead of asking `/connect/computers` every 15 seconds. It asks again only when a line shows something new, when you come back to it, and every 5 minutes while it is on screen. `Transports.real` does this; a Plugin changes nothing, and gets it with its next Version.
- `navigator.vibrate` works in an App inside Connect on iOS, where the browser has none: it taps through the Hub, so swipes and long presses are felt.
- An App goes immersive on a phone, and the Hub slides its tab bar away while it is: `<Immersive>` from `/ui` is a view over the page on the screen's own edges, such as a player; `PageShell`'s `immersive` makes a whole page so; `useImmersive(wanted)` only asks.
- `Watch` from `/ui` is a video's own page in the Hub, from Web Platform's Watch: the Hub's tab bar slides away while it is a page, and comes back when it shrinks into a mini player that sits above it, the same video playing on. Put it in `PageStack`'s `over`, or anywhere: it is drawn over the App's stacked pages.
