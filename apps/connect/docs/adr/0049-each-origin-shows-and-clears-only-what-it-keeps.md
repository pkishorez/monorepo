# Each origin shows and clears only what it keeps

> **Status:** partly replaced by [ADR 0067](./0067-plugins-run-only-in-hub-frames-and-connect-splits-into-packages.md). A Plugin page learns its Version and updates from its Host, not from a door's Session or the shell's attributes.

> **Prior status:** partly replaced by [ADR 0057](./0057-every-app-gets-one-page-from-the-kit.md). About is a tab of the drawer the app’s title opens, not a screen behind an info button.

A User can see what Connect keeps in this browser, and clear it, from two
places: a Plugin page's About screen and the Hub's Settings → Device. Each
shows and clears only what its own origin keeps.

**A Plugin page.** The kit puts an info button in `PageShell`'s header,
and `?about` opens it on load, so every Plugin has the About screen with no
code of its own. It shows the Version each Computer runs, which the door
adds to each `DoorComputer` of its Session, and whether the page is
updating, which the shell marks on the page's root as
`data-connect-ui` (the Version it loaded) and `data-connect-update` (the
watcher's state). It measures the Offline copy (ADR 0047) per account and
Computer by reading the tree's databases and folders, never creating one.
**Clear** unmounts the App, keeps no account (`keepAccounts([])`, the same
tidy a Plan runs) and reloads. The door's service worker cache stays, so a
page cleared offline still opens.

**The Hub.** Settings → Device measures `connect:device`, `connect:doors`
and each account's Listing, and links each app's About screen at
`<door>/?about`. **Clear** deletes every Listing and reloads. `connect:device`
and `connect:doors` stay, so the User stays signed in and a later sign-out
still tells each door to forget that account.

## Considered options

- **The Hub clears every app.** It would send each door a Plan that keeps
  no account. A door it never opened, or one that is offline, would keep
  its copy while the Hub said it was gone. Each origin clearing its own is
  what the browser can promise.
- **Clear-Site-Data.** It also drops the service worker and its cache, so a
  page cleared offline would no longer open.

## Consequences

- No new line and no new caller: everything is read and deleted in the
  browser. `mayCall` is unchanged.
- `DoorComputer` gains the optional `version`; older kits ignore it, and a
  page under an older shell shows its update state from the Session's `ui`.
- The browser's estimate covers the whole origin, the shell cache with it,
  so both screens label it as an estimate.
