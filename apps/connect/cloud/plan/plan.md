# Plan: the App's tree, from the Device down

> **Status:** the plan as it was before ADRs 0036–0040, kept for history; its words (App, Instance, Status Page) are the old ones.

What we agreed on for the Connect App (`apps/connect/cloud`), level by
level, and how far the work has got. Start a new session by reading
**Progress** at the end.

Screenshots live in `screens/`: `before/` is the App as it was, and each
redesigned screen gets its own `<step>-<screen>-{mobile,desktop}.png`.

```
Router
└── Device                 the browser: who is signed in here
    └── Account (page)     one signed-in person: their Computers and Plugins
        ├── Computers, Computer, Status, Plugin, All Plugins (pages)
        └── Settings (page)
```

## 1. Device (decided)

The root Actor. It knows the accounts on this browser and which one is
active. It draws nothing of an account's own.

### States

| State                                      | When                                  | Screen                                 |
| ------------------------------------------ | ------------------------------------- | -------------------------------------- |
| `Checking`                                 | no remembered account (first visit)   | spinner; "you're offline" when offline |
| `SignedIn { active, verified, switching }` | an account is remembered or confirmed | the Account page draws everything      |
| `SignedOut { accounts, busy, failed }`     | the server says no account is active  | Google, plus the other accounts here   |

- A remembered account shows at once as `SignedIn { verified: false }`.
  The check runs quietly behind it and sets `verified`, or moves to
  `SignedOut`.
- `Checking` rechecks every 5 seconds.
- Nothing ever switches to an account the person did not pick.

### Messages

`AccountsChanged`, `GoogleChosen`, `AccountChosen`, `AddAccountChosen`,
`SignOutChosen`, `SignInEnded`.

### Commands

`signInWithGoogle`, `switchTo`, `addAccount`, `signOut`, `pruneAccounts`.

### Workers

- `accounts`: follows auth-toolkit's state, sends `AccountsChanged`.
- `recheck`: only in `Checking`.

### Provides

- `ActiveAccount`: who is active, the other accounts, `switchTo`, `add`,
  `signOut`. Each one sends a Message to the Device.
- `AccountDatabases`, with the Account page: one account's databases
  (see Storage).

### Requires

Accounts, Network, Databases.

### Removed

- The `AccountSwitcher` Child. Switching is the Device's own Messages; the
  avatar menu is plain view code, reusing the recipe's pure components.
- The theme: it stays in its cookie (`view/shared/theme.ts`), untouched.
- `Copies`, `copiesLayer`, the `forget` Command, and the `Start` page.

### Cleanup

Each time the accounts signed in here are confirmed and differ from
before, `pruneAccounts` deletes the databases of every account no longer
signed in on this browser: `databases.account.keep(signedIn)` (see Storage).

## 2. Storage (decided)

Every database Connect keeps is listed once, in
`src/services/databases/contract/`, on the `Databases` Service (built):
`IDB.databases` and `IDB.each` from `@kestack/std-toolkit/db/idb`.

```ts
const list = IDB.databases(['device'], { account: IDB.each(['saved']) });

IDB.under(Databases, 'connect'); // real
IDB.under(Databases, 'connect-fake'); // pnpm dev
IDB.under(Databases, 'connect-story', { fresh: true }); // a Story, emptied first
```

```
connect:device                            remembered accounts (Device)
connect:account:<id>:<name>               the Account's, each name listed under account
connect:account:<id>:computer:<cid>:…     later levels, a group under account
```

- The Device Requires `Databases`. Each time the accounts signed in here
  are confirmed and differ from before, it asks `pruneAccounts`, which
  runs `databases.account.keep(ids)`: every other account's databases go,
  and every name the list no longer has. Offline, or before the sign-in
  service answers, nothing is deleted. A sign-out is confirmed as
  auth-toolkit remembers one: asked here, or the answer to the first
  check. Any other, such as the Auth Worker answering signed out for a
  moment as it restarts, deletes nothing until the next open checks.
- `AccountDatabases`, one account's copy, `databases.account.at(id)`,
  comes with the Account page, which Requires it, opens its databases from
  it by name, and adds their names to the list. A Capability built when
  `SignedIn` starts would keep the first account's copy after a switch,
  so it is provided where the account is fixed: by each Account page's
  own level, keyed by its account.
- The fake Auth Worker's memory, `connect-fake-auth-worker`, is outside
  the list on purpose: it stands for the Auth Worker's own storage, not
  the App's.
  The Layer is built when `SignedIn` starts, so it must be built again
  when the active account switches: that comes with the page key (§3).
- Two tabs can race: one prunes with a list confirmed just before
  another tab signs someone in. Harmless for copies fetched again;
  revisit with a Web Lock before anything kept only here (pins) lands.

## 3. Kabuki (decided)

- **Page key from the parent.** A parent's build can add to a page's key,
  so the Account page is made again when the active account changes:
  `pageKeys: { Account: (self) => activeId }`. Today a page's key is only
  its params and the reload count (`routing/page/page.ts`, `pagesOf`).
- **A gate.** The Account page does not exist while signed out, so its
  workers never run before sign-in.
- First test: `router.paths()` accepts a page with no path holding the
  others, with `/` as the Account page itself.

## 4. Account (decided)

A page with no path under the Device, made again for each account. It
holds the saved Computers and catalog in its own database, the sidebar,
the landing, and every page. Settings sits under it, so opening Settings
never stops the Account, but Settings reads only the Device's
`ActiveAccount` and `AccountDatabases`.

Routes keep their URLs; code that builds them changes from
`router.Settings(…)` to `router.Account.Settings(…)`.

### Refreshing

- The list of Computers is fetched every **30 seconds** (today 3).
- The person can reload it at once with the reload button, or by pulling
  the sidebar down on touch screens.

### The sidebar, top to bottom

1. **Connections**, full width at the very top. Not a rail entry.
2. **All Plugins**: one entry that opens a page listing every Plugin.
   Picking one opens its page.
3. **Pinned Plugins**: the Plugins this person keeps in the sidebar.
4. **At the bottom**: Settings and the account avatar.

### Connections

Modelled on `apps/code` on `main`
(`src/app/account/frame/sidebar/bars/header/header.tsx`):

- **The header**: the app mark, then two lines and a reload button.
  - Line 1: "No Connections", the one Connection's name, or "N Connections".
  - Line 2: how many are online, e.g. "2 of 3 online", or one
    Connection's status with its dot.
  - Reload: a round button that spins once per press.
- **The drawer**: pressing the header opens a bottom drawer (the
  `touch-layers` `Drawer`, centred and capped from `sm`), titled
  "Connections", one row per Connection:
  - a status dot: green online, amber connecting, red down;
  - the name;
  - its state, e.g. "Online · seen 2m ago", "Out of reach · last seen 3h ago";
  - what it runs, e.g. "3 Plugins";
  - extra details: `ke-connect` version, out of date.
- **Picking a row opens that Connection's page.** This differs from
  `apps/code`, where picking filters the sessions.
- **With no Connections**: the header says "No Connections" and has an
  Add button, which opens the setup steps.

A Connection is what CONTEXT.md calls a Computer. The UI says
"Connection"; the code keeps `Computer`.

### Computers are central, not required

A person may connect no Computer at all and use only Plugins that run in
the Cloud. So "no Computers" is not a dead end: All Plugins still lists
every Plugin, Cloud-only ones can be turned on, and an official Plugin in
use pins itself whether it runs in the Cloud or on a Computer. The "No
Computers" screen offers both: connect a Computer, or browse Plugins.
To check: which Plugins can run Cloud-only today (`Plugins` service's
`{ _tag: 'Cloud' }` source).

### Which Plugins are pinned

- By default, nothing is pinned.
- An **official** Plugin pins itself the moment it has at least one
  Instance on any Computer.
- A **Computer's own** (Local) Plugin never pins itself. The person pins
  it from All Plugins or its page.
- Any Plugin can be pinned or unpinned by the person, with a star.
- Pins are kept on this device, per account, in
  `connect:account:<id>:preferences`, and cleared with the account.

### Screens by case (mobile first, the same on desktop)

| Case                         | Sidebar                                               | Main screen                           |
| ---------------------------- | ----------------------------------------------------- | ------------------------------------- |
| No Computers, no Plugins     | "No Connections" + Add, All Plugins; Settings, avatar | connect a Computer, or browse Plugins |
| Cloud Plugins only           | "No Connections" + Add, All Plugins, pinned Plugins   | the first pinned Plugin               |
| Computers, no Plugins on any | Connections, All Plugins                              | All Plugins                           |
| Plugins in use               | Connections, All Plugins, pinned Plugins              | the first pinned Plugin               |
| This device offline          | as saved, marked not up to date                       | as saved                              |

## 5. Still to decide

1. **Each Computer its own Child Actor?** Today one loop at the root
   reaches every Computer, keyed by strings. A `Computer` Child per id
   would own its connection, statuses, Local Plugins and its storage
   (a `computer` group under `account` in the list of databases), and tell
   the Account what changes.
2. **Per-Computer status**: how often each Computer is asked for its
   Instances' statuses and Local Plugins (today every 3 seconds).
3. **Unpinning**: does an official Plugin unpinned by hand stay unpinned
   when it gains another Instance?
4. **All Plugins page**: official and Local together, and what each row
   shows (on which Computers, status, a star).
5. **Landing**: the first pinned Plugin, or the one used last, now that
   the account has somewhere to keep it.
6. **The Plugin page and the Plugin UI**: how it sits beside the
   sidebar, and how it loads. A session of its own.

## 6. Order of work

1. Kabuki: page key and gate, with tests and `docs/routing.md`.
2. std-toolkit: `IDB.databases` (done).
3. Connect Device: the States above, `ActiveAccount`; `pruneAccounts`
   (done).
4. Connect Account page: saved data, 30-second refresh and reload, the
   sidebar with Connections, All Plugins and pins, the empty screens.
5. ADR for the Device and Account split, storage and the sidebar; update
   CONTEXT.md and ADRs 0018, 0030 and 0031.

## 7. Redesign, one screen at a time

The screens look bad today (`screens/before/`). Each one is redesigned
from scratch with the Emil design skills (unslop-design, typography,
ui-polish, surfaces) over web-platform's own foundations
(`platforms/web-platform/src/ui/foundations`: tokens, type, depth,
motion). No invented colours, sizes or fonts. One screen at a time, mobile
first, shown as mobile and desktop screenshots, and approved before the
next.

1. Checking: first visit, nobody remembered, the check still out; and the
   same offline.
2. Sign in: nobody signed in; with other accounts still signed in here;
   a sign-in that failed.
3. Returning visit: the remembered account at once, a quiet mark while
   the check runs.
4. No Computers: connect one, or browse Plugins.
5. Then the sidebar: Connections, All Plugins, pins; then the Plugin page.

## Progress

The frontend is being rewritten from scratch, one Actor at a time: the
Device first, then the Account, then deeper. Each Actor: agree on it,
build it with fakes, render it, drive the fake into each state through
the DevTools MCP, screenshot mobile and desktop, agree on the UI, move on.
Only `apps/connect/cloud` changes; toolkits stay as they are.

What is there now (not committed):

- Deleted: the whole old frontend (`src/app`), the frontend services
  `cloud`, `copies`, `plugins`, `reach` and `sandboxes`, and `fake.css`.
  Kept: `src/server`, `src/client`, `src/worker.ts`, `services/network`.
- `src/` holds only the entry files: `start.tsx` (router, Device View,
  theme cookie, DevTools; picks a layer), `real.ts` (what production runs
  on), `fake.ts` (what `pnpm dev` runs on: one FakeWorld of every
  service's fake), `styles.css`.
- `src/services/`, each with `contract/`, `real/`, `fake/`:
  - `accounts`: Connect's `Accounts` (`Device/service/Accounts`), typed
    as auth-toolkit's. `real/` is auth-toolkit's `browser` over the Auth
    Worker, remembering the last account in the `device` database.
    `fake/` is auth-toolkit's sign-in fake (controls `SignInAs`, `Cancel`,
    `EndSignIn`), its cache in the same `device` database, and the fake Auth
    Worker's memory (who is signed in here) in its own table,
    `connect-fake-auth-worker`, so a reload keeps it, as the real one's
    cookie does. No localStorage.
  - `network`: online or not; `fake/` has `SetOnline`.
  - `databases`: every database Connect keeps (see Storage); its fake
    comes first in the FakeWorld, so the `accounts` fake uses it.
- `src/actor-device/`: the Device, the root Page, with no pages yet.
  - States: `Checking`, `SignedOut { accounts, busy, failed }`,
    `SignedIn { active, verified, others, signingOut }`; `failed` is
    `{ action: 'google' | 'switch', reason }`.
  - Messages: `AccountsChanged`, `GoogleChosen`, `AccountChosen`,
    `SignOutChosen`, `SignInEnded`. Commands: `signInWithGoogle`,
    `switchTo`, `signOut`. Workers: `accounts`; in Checking, `recheck`
    every 5 seconds. Data: `online`.
  - `view/`: `view.tsx` picks the screen; one folder per screen
    (`checking/`, `sign-in/` with `account-card` and `failure-note`,
    `signed-in/`); `shared/` holds `Frame` (the centred column, logo on
    top) and `Logo` (mark + "connect", `still | busy | offline`).
  - `tests/logic.test.ts`: 11 tests.

How to run it: `pnpm dev` here (the port is printed, it moves), `pnpm dev`
in `devtools/devtools` for the DevTools server on 14400 and its MCP.

Reaching each state: play its Story. Every state of the Device is one,
in `src/actor-device/stories/index.ts`, from five openings: for the first
time, while the sign-in service is slow (Checking held), while offline
with data another account left here (offline Checking), already signed in
with that data, and the same while the sign-in service is slow (SignedIn
not yet verified, then verified, or signed out when her sign-in has ended
meanwhile). The last three check the world too: the data of every account
no longer signed in is gone once the accounts are confirmed, and stays
while they are not. DevTools' Stories panel plays one with a click;
`kabuki_stories` lists them and `kabuki_play <id>` plays one. A play builds
the fake world anew on its own root, `connect-story`, emptied first, so
nothing saved in IndexedDB comes back. The
`accounts` fake's controls are auth-toolkit's `SignInAs`, `Cancel` and
`EndSignIn`, and Connect's `SignInInAnotherTab`, `EndSignInOf`, `ShowTab`
and `SetAuthWorker`; `network`'s is `SetOnline`; `databases`' is
`LeaveData`, an account's `saved` database left behind.

Screens (`screens/`), round 2, waiting for agreement:

- One frame for every Device screen (`view/entrance.tsx`): the logo, the
  two-dot mark and "connect" lowercase, bold, `text-screen` (28px), pinned
  30% down a centred column, so it never moves between screens; the
  screen's content below it, left-aligned.
- The mark is the only progress sign: its line draws from dot to dot and
  fades, over and over, while something is under way (checking, waiting
  for Google, switching, signing out); the line is gone, and the logo
  greyed, while offline. No status dots, no spinners.
- `1-checking`: the logo joining, "Checking who's signed in…" after 400ms.
- `2-sign-in`: "Your computers, wherever you are." and Google's button.
  Waiting for Google shows only the logo joining, no text.
- `2b-sign-in-choose-account`: accounts signed in on this browser as cards
  (photo or initial, name, email), as in the account switcher; tap one to
  continue as it. Then "Sign in with Google" for another.
- `2c-sign-in-failed`: a callout above the actions: "Couldn't sign in" /
  "Couldn't switch account", then the reason and "Try again." The Device
  keeps `failed` as `{ action, reason }`.
- `3-signed-in`: the logo only. The Device shows no account details or
  Sign out: those belong to the Account Actor (its avatar and settings).
- Screenshots hide the DevTools launcher (dev only), and freeze the line
  mid-draw with `document.getAnimations()` after setting the viewport.

Seen:

- Signing out with a second account here switches straight to it (the
  Auth Worker picks the next one). "Still signed in here" shows only when
  the active sign-in expires or is ended elsewhere.

Next: agree on the Device screens, then the Account Actor.
