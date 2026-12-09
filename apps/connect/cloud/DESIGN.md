# The Hub: design

The Hub on a phone first, then a desk. It is a quiet utility: graphite
neutrals, flat inset lists, and one rule that gives it its look: **the only
color on screen is state**. Green is running, amber is getting there, red
is failed, a hollow ring is stopped or unknown. Everything else is ink on
paper.

Words are [../CONTEXT.md](../CONTEXT.md)'s: Hub, Cloud, Computer, Plugin,
Collection, Official, Yours, Runner, Status, Plugin UI. The decisions behind
the model are ADRs
[0036](../docs/adr/0036-connect-speaks-in-fewer-words.md) to
[0039](../docs/adr/0039-a-plugin-ui-is-on-its-own-subdomain.md). The
web-platform rules in `platforms/web-platform/src/ui/composition.md` apply
everywhere; where this file is stricter, this file wins for the Hub.

## 1. The rules

1. **Build from web-platform components and blocks.** A button is
   `Button`, a question is `Dialog` (a drawer on a phone), a row is
   `ListItem`. A styled `<button>` or a hand-written gesture means a
   component is missing: add it to web-platform, don't draw around it.
2. **Color means state, and nothing else.** No accent color, no tinted
   cards, no colored icons. Status tokens (§2.2) go on dots, failures and
   the stale banner only.
3. **The last answer stays.** When Cloud stops answering, the Hub keeps
   showing what it last heard, under a `StaleBanner` that says so, and keeps
   asking.
4. **A change shows itself until it lands.** A Plugin being turned on,
   stopped, started or turned off reads "Turning on…", "Stopping…" and so on
   in its row; a Computer being removed or one of Yours being deleted dims.
   A change that fails says why in its row, with Retry and Dismiss. Nothing
   is queued, nothing is silently dropped.
5. **Thumb first, then the pointer.** 44px targets, 16px input text,
   `env(safe-area-inset-*)` on every edge, `100dvh` never `100vh`, hover
   only through Tailwind's `hover:`.
6. **Mono is for code, and only code.** `font-mono` is for what a person
   copies into a terminal or reads as program output: the connect command
   and Version hashes. Everything else is Inter.
7. **Turning off and deleting keep data, and say so.** Every such dialog
   says the Plugin's data stays on each Computer.
8. **Say a thing once.** A fact already on screen is not said again. Where
   a state isn't the subject of the screen, the normal one is quiet and only
   what differs gets words.

## 2. Tokens

### 2.1 Which layer

Components use semantic tokens through Tailwind utilities (`bg-background`,
`text-muted-foreground`, `bg-status-ready`). Never a raw `oklch()`/hex in a
component, never `dark:` in a component: the theme flips the variables. The
only raw values live in `apps/connect/cloud/src/styles.css`.

### 2.2 Color

**Neutrals** are web-platform's `light` and `dark` themes as they are.

**The Hub's own**, in `styles.css` as `:root { … @variant dark { … } }`,
exposed with `@theme inline` so `bg-status-ready`, `text-failed-foreground`
and the rest exist:

| Token               | Light                     | Dark                      | Use                                    |
| ------------------- | ------------------------- | ------------------------- | -------------------------------------- |
| `status-ready`      | `oklch(0.6 0.15 150)`     | `oklch(0.74 0.15 150)`    | Dot: Ready, Computer online            |
| `status-busy`       | `oklch(0.65 0.13 70)`     | `oklch(0.8 0.13 75)`      | Dot: Starting, a change on its way     |
| `status-failed`     | `oklch(0.577 0.245 27.3)` | `oklch(0.704 0.191 22.2)` | Dot: Failed                            |
| `status-idle`       | `oklch(0.708 0 0)`        | `oklch(0.556 0 0)`        | Hollow ring: Stopped, offline, unknown |
| `failed-foreground` | `oklch(0.52 0.2 27)`      | `oklch(0.76 0.12 22)`     | Every failure word                     |
| `failed-surface`    | `oklch(0.975 0.015 27)`   | `oklch(0.21 0.035 25)`    | A failure block                        |
| `failed-border`     | `oklch(0.9 0.05 27)`      | `oklch(0.33 0.07 25)`     | Its 1px ring                           |
| `stale-surface`     | `oklch(0.97 0.012 85)`    | `oklch(0.21 0.02 80)`     | The stale banner                       |
| `stale-foreground`  | `oklch(0.45 0.05 75)`     | `oklch(0.82 0.06 80)`     | Its text and icon                      |

`destructive` as text fails 4.5:1 on the failed tint; that is why
`failed-foreground` exists.

```
What color is this?
 ├── Something failed (a Plugin, a change)?
 │    ├── a dot → status-failed
 │    ├── words → text-failed-foreground
 │    └── a block of it → bg-failed-surface + ring failed-border
 ├── Is it a live status dot?
 │    ├── Ready / online → status-ready
 │    ├── Starting / a change on its way → status-busy
 │    └── Stopped / offline / unknown → ring status-idle, no fill
 ├── Is it the last answer while Cloud isn't answering? → stale-surface, stale-foreground
 └── Anything else → a neutral
```

A Plugin's dot on an offline Computer is its last known tone, drawn
`stale`: never plain green, because nobody knows.

### 2.3 Type

Inter for words, JetBrains Mono for code, both from
`@kestack/web-platform/ui/fonts.css`, with web-platform's roles:
`text-caption` (status lines, hints), `text-label` (buttons), `text-body`
(prose, inputs), `text-lede` (the sign-in line), `text-bar` (Computer
names, section headers like Yours), `text-screen` (one large title on a
full-screen message) and `text-title` (the first-Computer screen only).
`tabular-nums` on every time, count and hash. A caption joins at most three
facts with `·`.

### 2.4 Space

The Page gutter is 16px, 32px from a 48rem-wide Page, read from the Page's
container. Lists are inset cards (`INSET_LIST_CLASS`), rows two lines with
a glyph tile or a dot at the start, dividers inset to where the text
starts. A Computer's section is 24px below the one before.

## 3. Components

| Need                     | From                                                                                                                     |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| Buttons                  | `@kestack/web-platform/ui/components/button`                                                                             |
| Questions and sheets     | `…/components/dialog` with `phone="drawer"`                                                                              |
| Fields                   | `…/components/field`, `…/components/input`, `…/components/radio-group`                                                   |
| Row and Computer actions | `…/components/menu` behind a `⋯` ghost icon button                                                                       |
| Settings' two tabs       | `…/components/tabs`, `variant="pill"`                                                                                    |
| Lists and rows           | `List`, `ListSection`, `ListItem`, `ListText`, `ListTitle`, `ListCaption`, `ListDot`, `rowClass` from `…/ui/blocks/list` |
| Status                   | `StatusDot` from `…/ui/blocks/status-dot`                                                                                |
| Last answer kept         | `StaleBanner` from `…/ui/blocks/stale-banner`                                                                            |
| Relative times           | `Freshness` from `…/ui/blocks/freshness`                                                                                 |
| Frame                    | `Page`, `Header`, `TabBar` blocks, composed in the Hub's `TabShell`                                                      |

The Hub's own, in `actor-account/view/shared/`: `Glyph` and `GlyphTile` (a
Plugin's icon, `muted` when it is not on), the inset list classes, and
`ConnectCommand` (the command to copy that sets up a Computer).

## 4. The frame

The Hub is a `TabShell`: one tab per Plugin in use, then **Settings** at the
end.

- Below 48rem the tabs are web-platform's bottom `TabBar`; from 48rem they
  are a column at the side, with the theme and Account menus at its foot.
  On a phone those menus sit in Settings' header instead.
- A Plugin's tab shows its glyph. Its badge is a `busy` or `failed` dot
  when it is starting or has failed somewhere; Settings' badge is the
  Computers' worst state.
- Each tab's panel stays mounted when hidden (`hidden`, `inert`), so a
  Plugin UI keeps its place when the User comes back to it.

## 5. Screens

### Checking and signing in

While a first visit waits to hear who is signed in, the logo, busy; offline,
"You’re offline" under it, and the Hub asks again. Signed out: the logo,
"Your computers, wherever you are." (`text-lede`), why a sign-in failed if
it did, a card per Account still signed in on this browser, then Google's
button, "Sign in with Google" when there are cards and "Continue with
Google" when there are none. Nothing switches Account on its own.

### Opening an Account

- **Loading**: "Finding your Computers…" with a spinner.
- **Onboarding**, no Computer yet: "Connect your first Computer"
  (`text-title`), "Run this in a terminal on the computer you want to reach
  from anywhere. When it asks, sign in as <email>.", the connect command,
  and "Waiting for your Computer…" beside a busy dot.
- **Unreachable**, Cloud never answered: "Cloud isn’t answering", why, and
  that Connect keeps trying.

### A Plugin's tab

The Plugin UI fills the panel, in an iframe from its own subdomain, faded in
once it loads, with "Opening <Plugin>…" until then. When the Hub has no
address for Plugin UIs it says so: "<Plugin>’s page can’t be reached from
here".

When the Plugin isn't running anywhere it can be used, the panel says why
instead, over its glyph: "<Plugin> is getting ready", "ran into a problem",
"is on a Computer that’s offline" or "isn’t running", with one line on when
the page opens. Under it, a row per Computer it is on: a dot, the
Computer's name, its Status line (with "Offline ·" before it when the
Computer is), and a `secondary` "Start" when it is stopped on an online
Computer. Last, a ghost "Open Computers".

### Settings → Computers

Header "Settings" with a `+` ghost button, "Connect another Computer",
which opens the connect command in a dialog. Then, if Cloud isn't answering,
the stale banner. Then a section per Computer:

- **Its header**: its name (`text-bar`) and one caption with a dot:
  "Online", "Online · Needs an update", "Offline · seen <time>" or
  "Removing…". A `⋯` menu: **Rename…** (a dialog; empty brings back the name
  the Computer gives itself) and **Remove from Connect…** (a dialog: Cloud
  forgets it; running the connect command on it brings it back).
- **The Plugins on it**: a row each, glyph, title, and its Status as a dot
  and line, "· Docker" after it under the Docker Runner. A `⋯` menu:
  **Stop** or **Start**, **Change Runner…** (Process: "Runs straight on the
  Computer." or Docker: "Runs in a container, kept apart."), and **Turn
  off…** (a dialog: it stops there, and what it keeps there stays).
- **Official** and **Yours**: the Plugins of the Collection not on this
  Computer, glyph muted, title and what it is about, and a `secondary`
  "Turn on", which turns it on under Process.

A failed change shows under its row, or under the Computer's header, with
why, Retry and Dismiss.

Last, **Yours** for the whole Account: "Plugins you uploaded. Only you see
them.", a row per Plugin with a `⋯` **Delete…**: "Cloud forgets it and it
stops on every Computer. Its data stays on each Computer, so uploading it
again picks up where it left off."

### Settings → Hub

The Hub's own build: the Version running here, the one live on Cloud, and
whether an update is waiting ("Up to date", "Update available" with a
Reload button, "Downloading the update…", "Couldn’t check for updates");
each time can be pressed to show the exact moment. Then **Plugins**: each
Plugin in use with its title, the line its Version Log gives it, its hash
and the Minimum CLI it needs, and a note that a Plugin UI loads its latest
Version each time it opens.

## 6. Copy

Sentence case, curly quotes, `…` not `...`, names of things exactly as
CONTEXT.md capitalizes them (Computer, Plugin, Runner, Cloud). Never
"Oops", "Something went wrong", "Error:", exclamation marks, emoji.

## 7. Platform baseline

`viewport-fit=cover`, `theme-color` per scheme, `color-scheme: light
dark`, no tap highlight, `overscroll-behavior: contain` on every scroller,
`antialiased` once on `body`. The shell is `h-dvh`. Test on a real iPhone,
installed and in Safari, and a real Android before calling a gesture done.
