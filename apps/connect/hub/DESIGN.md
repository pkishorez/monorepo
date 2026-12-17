# The Hub: design

The Hub on a phone first, then a desk. It is a quiet utility: graphite
neutrals, flat inset lists, and one rule that gives it its look: **the only
color on screen is state**. Green is running, amber is getting there, red
is failed, a hollow ring is stopped or unknown. Everything else is ink on
paper.

Words are [CONTEXT.md](CONTEXT.md)'s and [../CONTEXT.md](../CONTEXT.md)'s.
On screen a Plugin is an **app**. The web-platform rules in
`platform/web-platform/src/ui/composition.md` apply everywhere; where this
file is stricter, this file wins for the Hub.

## 1. Rules

1. **Build from web-platform.** A button is `Button`, a question is a
   sheet, a row is `ListItem`, the frame is `TabBar`, `Page` and `Header`,
   an app's page is `IFrame`. A hand-drawn control means a component is
   missing: add it to web-platform.
2. **Color means state, and nothing else.** No accent, no tinted cards, no
   colored icons. Status tokens go on dots, failures and the stale banner.
3. **The last answer stays.** When Cloud stops answering, the Hub keeps
   what it last heard under a `StaleBanner`, and keeps asking. Offline, it
   shows the Listing it kept under "This browser is offline.". An app on an
   offline Computer shows "Last known: …" with a stale dot, never plain
   green.
4. **A change shows itself until it lands.** "Stopping…", "Adding…",
   "Removing…" in its row; a Computer or app being removed dims. A refused
   change says why beside it, with Retry and Dismiss. Nothing is queued.
5. **Thumb first.** 44px targets, 16px input text, `env(safe-area-inset-*)`
   on every edge, `dvh` never `vh`, hover only through `hover:`.
6. **Mono is for what you copy**: the connect command and the command
   that adds an app of your own.
7. **Removing keeps data, and says so.** Every such sheet says the app's
   data stays on each Computer.
8. **Say a thing once.** The normal state is quiet; only what differs gets
   words.

## 2. Tokens

Components use semantic tokens through Tailwind (`bg-background`,
`text-muted-foreground`, `bg-status-ready`), never a raw color and never
`dark:`. The raw values live in `src/styles.css`, light and dark:

| Token               | Use                                       |
| ------------------- | ----------------------------------------- |
| `status-ready`      | Dot: Ready, Computer online               |
| `status-busy`       | Dot: Starting, a change on its way        |
| `status-failed`     | Dot: Failed                               |
| `status-idle`       | Hollow ring: Stopped, offline, unknown    |
| `failed-foreground` | Every failure word                        |
| `failed-surface`    | A failure block, ringed `failed-border`   |
| `stale-surface`     | The stale banner, text `stale-foreground` |

Type is web-platform's roles: `text-caption` for status lines and hints,
`text-label` for buttons, `text-body` for prose and inputs, `text-bar` for
Computer and app names, `text-title` for the first-Computer screen only.
`tabular-nums` on every time and hash. A caption joins at most three facts
with `·`. The Page gutter is 16px, lists are inset with dividers that start
where the text does.

## 3. The frame

The Hub is a `TabShell`: **Computers**, then one tab per app that is on
somewhere, then **Settings** at the end. Below 48rem it is web-platform's
bottom `TabBar`, which scrolls sideways when the apps outgrow it; from
48rem it is a rail at the side. An app's tab shows its glyph, with a red or
grey dot when it failed or is only on an offline Computer. Each panel stays
mounted once opened, at its real size, so an app keeps its place. The Hub
remembers each Account's last tab on this device, so it outlives a reload
and goes when the account signs out.

## 4. Screens

### Checking and signing in

While a first visit waits to hear who is signed in: the logo, busy;
offline, "You’re offline" under it. Signed out: the logo, "Your computers,
wherever you are.", why a sign-in failed if it did, a card per Account
still signed in here, then Google's button.

### Loading and unreachable

"Finding your Computers…" with a spinner. If Cloud never answered: "Cloud
isn’t answering", why, and that Connect keeps trying.

### Computers

Every Computer on one screen, or one picked from the list under the title.

**The title** is the Plugin kit's, built from web-platform: top left, one
button with a chevron and one fixed 20px line under it, in caption. On a
screen wide enough for the rail it starts where the content does.

| Showing                      | Title               | Line                      | Top right    |
| ---------------------------- | ------------------- | ------------------------- | ------------ |
| Every Computer, of 2 or more | "Computers"         | "2 of 3 online"           | "+"          |
| One Computer                 | its name, cut short | its dot and its caption   | its `⋯`, "+" |
| No Computer yet              | "Computers", plain  | empty, at the same height | nothing      |

An Account with one Computer always shows that one. With two or more it
shows them all until one is picked, and again when the picked one is
removed, here or from another browser.

**The list** opens from the title: under it on a wider screen, a drawer
from the bottom on a phone (640px and a coarse pointer, as the kit's). It
scrolls past 28rem, with its last row held in sight.

- "All Computers", with "2 of 3 online" under it, only with two or more.
- A row per Computer: its dot, its name, its caption. One being removed
  dims.
- A check on the row that shows. A tap picks it and closes the list.
- Under a hairline, "Check again", which closes the list and refreshes.

**"+"** opens "Connect another Computer": the connect command, in a sheet.

| The Computer       | Dot    | Caption                            |
| ------------------ | ------ | ---------------------------------- |
| Online             | green  | "Online · Mac · 2 apps"            |
| Online, nothing on | green  | "Online · Mac · No apps yet"       |
| Offline            | hollow | "Offline · seen 3 min ago · Linux" |
| Its CLI is too old | red    | "Needs an update · Mac"            |
| Being removed      | amber  | "Removing…"                        |

**A Computer's `⋯` menu**: **Rename…** (a dialog; empty brings back the
name the Computer gives itself) and **Remove from Connect…** (confirm:
Cloud forgets it, its apps and data stay on it). A refusal says why under
the Computer's name, with Retry and Dismiss.

**No Computer yet**: "Connect your first Computer", one line that says to
run the command in a terminal, that it needs Node, and the email to sign in
as, then `npx @kestack/connect@latest` to copy and "Waiting for your
Computer…". The first Computer to arrive shows by itself.

**Refreshing**: pull the screen down. Only what is under the header moves;
the title, the line and "+" stay still. A ring draws with the finger, turns
while Cloud is asked, then reads "Up to date" or "Couldn’t reach Cloud" for
a second and goes. "Check again" in the list does the same for a mouse.

**Every Computer**: the stale banner if Cloud stopped answering, then a card
per Computer, 16px apart. A card being removed dims. In each, in this order:

- Its head: its name in `text-bar`, its dot and caption under it without
  the count of apps, and a chevron. A tap shows that Computer alone.
- Its apps in one row: the glyph on a tile and the title under it. The row
  scrolls sideways when they outgrow the card. A tile has a dot only when
  its app is not simply Ready. On an offline Computer the tiles dim. A tap
  opens the app's drawer.
- **Add**, a last dashed tile, opens the Add drawer. It shows only while
  Cloud offers an app that is not on this Computer. With nothing on it and
  nothing to add: "No apps yet".
- A refusal, when Cloud did not take a change, with Retry and Dismiss.
- One line at the foot for the worst thing that needs the User, and its
  button: a Connect too old to use, apps that wait for an update, an app
  that isn’t working, an update that is ready, an update on hold. With
  nothing wrong there is no line.

**One Computer**: the stale banner, then, in this order:

- **When it needs an update**, one failure block: "This Computer’s Connect
  is too old to use. Run this on it:" and the connect command to copy. Its
  apps show what was last known.
- **Apps on this Computer**: a row per app that is on here, with its glyph,
  title, a dot and one status line. A tap opens the app's drawer. The line
  says "Ready", the app's own line, "Stopped", "Downloading…" while the
  Computer prepares it, "Updating…" while it is Ready on an older Version
  than Cloud offers and no update is held, "Last known: …" on an offline
  Computer, and "Starts when this Computer is back" for an app added while
  it was offline. "· Docker" follows under Docker, "· Local" for an app of
  the User's own, "· Update on hold" for a held update.
- **Add an app**, one quiet last row while there is one to add, opens the
  Add drawer. With nothing on the Computer it is a button, "Add your first
  app". With nothing on it and nothing to add: "No apps to add yet."

**An app's drawer**: its title, its status line and the Computer's name. Its
whole reason when it isn’t working, and why an update is on hold. Then
**Reload** when it isn’t working and **Stop** or **Start**, both only while
the Computer can be used, and **Remove from this Computer…**, which asks in
the same drawer: it stops here, its data stays on this Computer.

**The Add drawer**: the official apps Cloud offers that are not on this
Computer, each with its title, its one line about it and **Add**. An app
that asks for something says what it may do, in the same drawer, before it
is added. A row says "Adding…" until Cloud has taken it, then the drawer
closes and the app is on the Computer. A refusal says why under the row,
with Retry and Dismiss. One caption at the end: "Your own app:
`ke-connect add ./local-<name>`".

### An app's tab

The app's page fills the panel in its App frame: on the web a sandboxed
frame of the page the Hub builds from the app's Bundle, in the phone app the
Installed page. One that draws within 100 ms, as a page already built or
installed does, just fades in. Otherwise the logo, busy, is at its center
until the page says it has drawn, for 300 ms at least, with "Opening
<App>…" under it after two seconds; then one fades out as the other fades
in. When Cloud can’t give the page it says "<App> didn’t open" and why, and
a page that can’t start says the same with its own reason, each with **Try
again** (ADR 0054).

Once drawn, the page stays while the app restarts, fails or is stopped. The
Hub adds nothing to it: the line under the app's own title says what is
wrong (ADR 0057).

When every Computer that runs it is offline, or this device is, a page
already built in this tab, or installed on the phone, still opens. In the
phone app it shows what it kept on this device, such as Library's offline
copies; on the web the page keeps nothing between visits. An app not yet open here that runs nowhere it can
be used has no page. The panel is one `PageMessage`, placed where the app's
own would be, so going from one to the other moves nothing: "Getting <App>
ready…" with a spinner, "<App> isn’t working" with the Computer, its whole
reason and **Reload**, or "<App> is stopped" with **Open Computers**.

### Settings

Header "Settings" and pill tabs **Apps**, **Account**, **Device**.

- **Apps**: a card per app on the account's list. Under its title,
  "Official" for an official app, and its folder for an app of the User's
  own. Then a switch per Computer, and a `⋯` with **Remove…** (confirm). A
  new account has none, and says "No apps yet. Add one from Computers."
- **Account**: the Accounts on this browser to switch to, add one,
  **Sign out** and **Sign out of every Account**.
- **Device**: "Appearance", the theme. The build this page runs and where
  a newer one is: downloading, reloading into it (by itself, with no
  button), or waiting for the next start. "Storage", the browser's estimate
  at the section's end, then a row per thing Connect keeps here with its
  size: who is signed in, and each account's Computers and apps. Whether the browser keeps it for good, with **Keep
  it** (or **Ask again**) to ask. **Clear Connect's data on this
  device…** (confirm, then it reloads), which says each app clears its own.

### A Plugin's page

The kit draws it, the same for every app (ADR 0057). Top left, one button:
the app's title with a chevron, and one fixed 20px line under it, in caption.
The line names the Computer, or "3 Computers" in an app that shows them
together. When something is wrong it has a dot and says what: "Studio is
away", "Not working on Studio", "1 of 3 Computers online", "This phone is
offline". Connecting stays silent for two seconds. While nothing is wrong and
a Computer it shows still runs an older Version of an official app than the
newest release, it has the busy dot and says "Updating…", or "Updating on
Studio…" and "Updating on 2 Computers…" in an app that shows them together.
The line cross-fades in 150ms and nothing else moves. The top right is the
app's own.

The title opens a drawer, from the bottom on a phone and under the title on
a wider screen, with two tabs at one height:

- **Computers**: a row per Computer with its dot and status, the whole reason
  and **Reload** where it isn't working. In an app of one Computer, a tap
  picks it.
- **About**: the Version of the page, "Up to date", "Updating to <v>…" or
  "Offline". For an official app the Version is the release's 12 characters
  in mono, with the release note under it on one line, then "Up to date ·
  Built 2 hours ago". The time counts while the drawer is open, and a tap
  switches it to the exact date and time, and back. The note and the time
  show only while the page runs the newest release. What this device keeps,
  in all, per Computer of the account and
  for other accounts. **Clear saved data…** asks once, in place,
  with **Cancel** and a destructive **Clear**.

With a saved copy, the content stays and is read-only; a text field says
"Read-only for now". With nothing to show, one `PageMessage` has at most one
button. A change the Computer did not take says so on its own item, "Not
saved · Try again", never in a banner.

## 5. Copy

Sentence case, curly quotes, `…` not `...`, names as CONTEXT.md capitalizes
them (Computer, Cloud), and "app" for a Plugin. Never "Oops", "Something
went wrong", "Error:", exclamation marks or emoji.

## 6. Platform

`viewport-fit=cover`, `theme-color` per scheme, `color-scheme: light dark`,
no tap highlight, `overscroll-behavior: contain` on every scroller,
`antialiased` once on `body`, an `h-dvh` shell. Check gestures on a real
iPhone, installed and in Safari, and a real Android.
