# Every app gets one page from the kit, and nothing on it moves

> Replaces parts of [ADR 0049](./0049-each-origin-shows-and-clears-only-what-it-keeps.md), [ADR 0054](./0054-an-app-page-says-when-it-has-drawn.md) and [ADR 0056](./0056-a-plugin-checks-its-computer-before-it-starts.md).

Each app drew its own header, its own list of Computers and its own words
for trouble. A banner came in over the content when a Computer went away, a
line came in under the page when the app restarted, and the list gave its
room back when they left. The page jumped whenever something went wrong,
which is when people look at it hardest.

**The kit draws the page.** `Plugin.ui` mounts a Page Actor and puts the App
inside it. The page has the app's title with one line under it, a drawer the
title opens, and one message for when there is nothing to show. The top right
is the app's own.

**An app says what it shows.** `shows: 'one'` is an app of one Computer at a
time (Todos, Bookmarks, Video); `shows: 'all'` shows every Computer together
(Bot). It gets its Computers as Props, `Plugin.One` or `Plugin.All`, each with
`reachable` and what is wrong there. It no longer reads Connect itself.

**The line under the title says it all.** It names the Computer, or says how
many there are, and turns into what is wrong: "Studio is away", "Not working
on Studio", "This phone is offline". It is always one line of the same
height, so only its words change.

**The drawer has two tabs.** Computers lists each with its Status, its full
reason and Reload, and picks one where the app shows one. About is what
`?about` opened before.

**Three cases when something is wrong:**

- This device has a saved copy: the content stays, read-only. Where every
  Computer shows together, only that Computer's items fade.
- It has nothing: one message at a fixed place, with at most one button.
- A change was not taken: the item itself says so, with Try again.

**The Hub adds nothing to an open page.** The line it drew under the frame is
gone, since the page says the same. Before a page can open, the Hub's tab
shows the same message, at the same place.

## Considered options

- **Leave the header to each app, and share components**: rejected. Four
  apps already said "away" in four ways.
- **A banner that overlays the content**: rejected. It hides what it talks
  about.
- **Queue changes while a Computer is away**: rejected, as before: a change
  needs its Computer to answer it.

## Consequences

- No new line and no new caller (ADR 0041, ADR 0043).
- `PageShell` takes `end`, `inner`, `dock` and children, no title.
  `ComputerSwitcher`, `ComputerTitle`, `Plugin.Computers`, `Plugin.Picked` and
  `Plugin.pick` are gone. A Version already published bundles the kit it was
  built with, so it looks as it did until its next Version.
- An older page inside the newer Hub has neither the Hub's line nor the new
  one while its app restarts. It still shows its own offline banner.
