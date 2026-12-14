# Browser caches form one tree per origin, and are kept, not dropped

> **Status:** partly replaced by [ADR 0067](./0067-plugins-run-only-in-hub-frames-and-connect-splits-into-packages.md). There are no Plugin door origins or Tidy page: a web Plugin frame keeps nothing past its life, and the Hub hands a Plan to the page over Host RPC.

> **Prior status:** partly replaced by [ADR 0050](./0050-apps-keep-their-data-on-this-device-in-sqlite-on-opfs.md). A Plugin origin's tree is SQLite files in OPFS, not IndexedDB databases; a browser without OPFS, Workers or Web Locks keeps it in memory. The tree, the Tidy page and Plans stand.

A Browser keeps an **Offline copy** on two kinds of origin: the Hub's,
`connect.<zone>`, and each Plugin door's, `<plugin>-plugin.<zone>`. Each
origin keeps one tree, Device → Account → Computer → Plugin, so leaving any
level (an account signed out, a Computer removed, a Plugin removed or
turned off) removes exactly what was kept under it, and other accounts on
the same Browser keep theirs.

The Hub cannot open a Plugin origin's storage. So every Plugin door serves
a **Tidy page** at `/connect/tidy`: Cloud's HTML, needing no Principal and
serving no data, with `frame-ancestors` only the door's own Hub. The Hub
frames it hidden. The page posts `TidyReady` to that Hub, takes one
**Plan** whose message comes from that Hub, imports the Plugin's
`/ui/ui.mjs` and runs `tidy(plan)` on it, then answers `Tidied` or
`TidyFailed`. The kit in the Plugin's own bundle defines the tree and
cleans it, whether its page or the Tidy page runs, so there is one owner
per origin. A Plan says only what to keep (`Accounts { keep }`,
`Computers { account, keep }`), never what to drop.

A door also answers `/connect/computers` with `{ account, computers }`, the
Active Account's id beside the Computers `/computers` lists, so the kit
keys its tree by account. `/computers` stays as it is for published
bundles.

The door's service worker serves its kept shell and UI files when the
network fails or the door answers 5xx (no Computer online, or one that did
not answer), and the kept UI files on 401, so a Tidy page can still run
the Plugin's `tidy` after the last account signed out. It never handles
`/connect/*`, so a Tidy page is never kept as the page.

Deletion runs only from a fresh answer: the Hub prunes an account only once
the sign-in is verified, plans a door only from a fresh listing, and the kit
prunes Computers only from a fresh `/connect/computers`. Offline never
deletes anything. A failed Plan leaves the data and is retried.

## Access

Nothing here is a new line or caller (ADR 0041, ADR 0043). The Tidy page
and `/connect/computers` are on the You line, on the door's own origin.
The Tidy page reaches no Computer and reads no data; the bundle it imports
is fetched through the existing `/ui/` route with the same checks. The
Hub's message to it stays inside the Browser, and carries only account and
Computer ids the Plugin origin needs to keep its own caches.

## Names are frozen

A newer Hub hands Plans to an older bundle, and the reverse. The routes
`/connect/computers` and `/connect/tidy`, the `DoorSession`, `Tidy` and
`TidyAnswer` schemas, the kit's root `connect-plugin`, its level names, and
its Replica `connect` change additively only, as the Heartbeat does.

## Considered Options

- **A `Clear-Site-Data: "storage"` route**: rejected. It wipes every
  account on that origin and the cached shell, cannot say "drop Computer
  c", and Browsers handle it differently on a framed response.
- **A tidy script bundled by Cloud**: rejected. It is a second copy of the
  kit's tree, drifting from the kit inside each Plugin's bundle.
- **Only the kit prunes, when its page runs**: rejected. A removed Plugin's
  page never runs again, and the kit cannot know which accounts signed out.
  The kit still prunes Computers on every fresh list, as a second path.

## Consequences

- Importing a Plugin's bundle on the Tidy page runs its module's top level,
  so the kit's `Plugin.ui` does nothing at import time.
- A bundle with no `tidy` answers `Tidied`: it kept nothing in the tree.
- A third-party Plugin may shadow `tidy`; that harms only its own origin.
- The kit keeps the Computers in its Replica `connect` from fresh Sessions
  only, so a page opened offline lists the last ones, each shown offline
  until a fresh Session answers.
- A browser without IndexedDB keeps the kit's tree in memory, for as long
  as the page.
- The Hub's own tree is `connect`: `device` (who is signed in here),
  `doors` (each Known door and the Plans it is owed) and `replica` (one
  Listing per account). The Device prunes the Listings of accounts no
  longer signed in and owes their doors an Accounts Plan; each Account
  owes its doors a Computers Plan from its fresh Listing. Offline, nothing
  is deleted and no Plan is sent.
- The Hub asks Cloud for a Listing as the account it belongs to, with
  `expect-user`, so a Listing never holds another account's answer.
