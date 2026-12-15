# Apps keep their data on this device in SQLite on OPFS

> **Status:** partly replaced by [ADR 0067](./0067-plugins-run-only-in-hub-frames-and-connect-splits-into-packages.md). Only a Plugin page in the native Shell keeps SQLite on OPFS; on the web its sandboxed frame keeps its Replicas in memory. Partly replaced by [ADR 0068](./0068-a-plugin-page-keeps-one-file-per-account.md): an account's rows are one file.

A Plugin page keeps its Offline copy (ADR 0047) in SQLite files in the
origin's OPFS, not in IndexedDB. The kit opens one pool of files per
origin, named `connect-plugin`: `connect-plugin:device`, the last account,
and `connect-plugin:account:<a>:replica/…`, one file per Instance of each
account's Replicas. A Computer's Files stay in the private folder
`connect-plugin/account/<a>/computer/<c>/`. The Video Plugin keeps each
offline copy as an `.mp4` in OPFS with a `<name>.json` beside it.

**Why.** On iOS, a Plugin page runs in the Hub's frame on another origin.
Measured on iOS 27, in a Safari Home Screen app and in the Capacitor app
alike, that frame's IndexedDB and localStorage are wiped at every app
launch. This happens even with Storage Access granted, and even with
cross-site tracking allowed. OPFS, the Cache API and cookies stay. So every
launch refetched every Replica, and an offline launch showed nothing.

**How.** std-toolkit's `OpfsSQLite.pool` runs SQLite's wasm build with its
`opfs-sahpool` file system, in one dedicated worker per origin. Only one
worker may hold the files, so the tabs of an origin elect one Leader with
the Web Lock `std-toolkit/sqlite/connect-plugin`. The Leader runs the
worker; every other tab sends each ask over a BroadcastChannel and the
Leader answers. A tab that loses its Leader sends again what is
unanswered. A transaction is one ask, so it never spans two Leaders. The
Replica Store is `SqliteStore`, shared by tabs as the IndexedDB Store was.
The worker and `sqlite3.wasm` are inlined into each Plugin's `ui.mjs`,
which grows by about 2.5MB.

**Measured on an iPhone.** 1000 writes in one transaction take about 20ms.
A write on its own takes about 0.3ms, and a read about 0.02ms. That is fast
enough that the Store did not change shape.

## Considered options

- **IndexedDB, only at the top level.** A page opened on its own origin
  keeps its IndexedDB. But a Plugin page in the Hub's frame is the main
  way to use it, and the Hub cannot read a Plugin origin's storage. Moving
  every page to the top level would undo ADR 0039.
- **Storage Access.** Granted, it did not stop the wipe on iOS. It also
  asks the User for each app.
- **The native app alone.** The Connect app keeps the frame in a
  WKWebView, and the wipe was measured there too. A Home Screen app still
  needs to work.
- **Raw files in OPFS.** Files survive, but the Replica Store needs
  queries, indexes and transactions. Writing those again over files would
  be a second database. Video's copies are raw files, since each is one
  blob with one record beside it.
- **SQLite on OPFS.** Chosen. It survives the relaunch, it is the same
  SQLite adapter a Computer uses, and `opfs-sahpool` needs no COOP or COEP
  headers, so the Hub's frame and the door's pages need no change.

## Consequences

- On first open, the kit deletes the old IndexedDB databases named
  `connect-plugin` or `connect-plugin:*`. Their data is a disposable cache
  and is fetched again. Video deletes its old `video-offline` database
  and `videos` folder; copies kept there must be kept offline again.
- A browser without OPFS, Workers or Web Locks keeps the whole tree in
  memory, for as long as the page.
- The tree's names, `keep`, `tidy` and Plans work as before: the tree is
  the same, over files instead of databases. The About screen counts the
  bytes of each file and the rows of each Replica file.
- A Video copy is whole only when its `.mp4` and its `.json` are both
  there and valid; the `.json` is written after the `.mp4` closes. Any
  other copy is deleted, so a launch cut short leaves no half copy.
- No new line and no new caller: everything stays in the browser.
  `mayCall` is unchanged.
- The Hub's own tree, `connect`, is not moved by this decision.
