# Connect App: design

The App on a phone first, then a desk. It is a quiet utility: graphite
neutrals, flat lists, and one rule that gives it its look: **the only color
on screen is state**. Green is running, amber is getting there, red is
failed, a hollow ring is stopped or unknown. Everything else is ink on paper.

Words are [../CONTEXT.md](../CONTEXT.md)'s: Computer, Instance, Runner,
Plugin Status, Status Page, Plugin UI. Decisions behind the model are ADRs
[0020](../docs/adr/0020-a-plugin-is-a-server-on-the-address-it-is-given.md)
to [0024](../docs/adr/0024-the-release-log-describes-the-plugin-and-each-release.md).
The web-platform rules in
`platforms/web-platform/src/ui/composition.md` apply everywhere; where this
file is stricter, this file wins for Connect.

A clickable prototype of every screen below, with working swipes, is in
`/tmp/connect-design/` (open `index.html`; the `?` button lists every
state). It is a sketch in plain HTML: copy its numbers, not its code.

## 1. The ten rules

1. **Build from web-platform components and `@kestack/use-gesture`.** A
   button is `Button`, a sheet is `Drawer`, a swipe is `useSwipe` or
   `useSidebar`. A styled `<button>` or a hand-written `pointermove` handler
   means a component is missing: add it to web-platform, don't draw around
   it.
2. **Color means state, and nothing else.** No accent color, no tinted
   cards, no colored icons. Status tokens (§2.2) go on dots, the Failed card
   and failure text only.
3. **Every screen paints from IndexedDB first.** A cached copy renders on
   the first frame with how old it is; the network only refreshes it. A
   skeleton shows only when nothing was ever saved.
4. **A write that can't happen is disabled, with the reason beside it.**
   Never queued, never silently dropped, never a toast after the fact (§6).
5. **The screen follows the finger 1:1.** No `FOLLOW` factor. What a swipe
   reveals (the screen below, the Chats drawer) is drawn under it and moves
   with it.
6. **Swipe right means "up a level", everywhere.** On a stacked screen it
   goes back; in Bot on a phone it opens Chats. There is no swipe forward
   and no swipe left to navigate.
7. **Decide on distance OR velocity, seeded springs, no bounce** (§5
   numbers). A release that rested 90ms is placed, not thrown.
8. **Thumb first.** 44px targets, 16px input text, the screen's one primary
   action in the bottom dock, `env(safe-area-inset-*)` on every edge bar,
   `100dvh` never `100vh`, hover only through Tailwind's `hover:`.
9. **Identifiers are mono, names are sans.** Instance names,
   `plugin/instance`, paths, hashes, versions, logs and tool calls are
   `font-mono`; Computer names and prose are Inter.
10. **Delete keeps data, and every delete says so.** Deleting an Instance
    names the folder its data stays in and how to get it back.

## 2. Tokens

### 2.1 Which layer

Components use semantic tokens through Tailwind utilities (`bg-background`,
`text-muted-foreground`, `bg-status-ready`). Never a primitive, never a raw
`oklch()`/hex in a component, never `dark:` in a component: the theme flips
the variables. The only raw values live in
`apps/connect/cloud/src/styles.css`, which this section defines.

### 2.2 Color

**Neutrals** are web-platform's `light` and `dark` themes as they are
(`platforms/web-platform/src/ui/foundations/tokens/themes/{light,dark}.ts`).
Connect uses these and no others:

| Token                     | Light                        | Dark                         | Use                                                  |
| ------------------------- | ---------------------------- | ---------------------------- | ---------------------------------------------------- |
| `background`              | `oklch(1 0 0)`               | `oklch(0.145 0 0)`           | Every screen, bars, docks, drawer                    |
| `foreground`              | `oklch(0.145 0 0)`           | `oklch(0.985 0 0)`           | Text, icons                                          |
| `muted-foreground`        | `oklch(0.556 0 0)` 4.7:1     | `oklch(0.708 0 0)` 7.6:1     | Secondary text, chevrons, runner                     |
| `muted`                   | `oklch(0.97 0 0)`            | `oklch(0.269 0 0)`           | Log block, user message bubble, glyph tile, skeleton |
| `accent`                  | `oklch(0.97 0 0)`            | `oklch(0.269 0 0)`           | Row pressed/hovered                                  |
| `border`                  | `oklch(0.922 0 0)`           | `oklch(1 0 0 / 10%)`         | Hairline dividers, outlines                          |
| `input`                   | `oklch(0.922 0 0)`           | `oklch(1 0 0 / 15%)`         | Field edges                                          |
| `primary` / `-foreground` | `oklch(0.205 0 0)` / `0.985` | `oklch(0.922 0 0)` / `0.205` | The one primary Button                               |
| `destructive`             | `oklch(0.577 0.245 27.3)`    | `oklch(0.704 0.191 22.2)`    | Destructive Button fill only                         |
| `popover`                 | `oklch(1 0 0)`               | `oklch(0.205 0 0)`           | Sheets, dialogs, menus                               |
| `ring`                    | `oklch(0.708 0 0)`           | `oklch(0.556 0 0)`           | Focus outline (neutral, never colored)               |

**Connect's own**, new, in `apps/connect/cloud/src/styles.css` as
`:root { … @variant dark { … } }` (the pattern `apps/docs/src/client/styles.css`
uses), then exposed with `@theme inline { --color-status-ready: var(--status-ready); … }`
so `bg-status-ready`, `text-failed-foreground` etc. exist. All in sRGB.

| Token               | Light                   | Dark                   | Use                                                                | Contrast on `background`                  |
| ------------------- | ----------------------- | ---------------------- | ------------------------------------------------------------------ | ----------------------------------------- |
| `status-ready`      | `oklch(0.6 0.15 150)`   | `oklch(0.74 0.15 150)` | Dot: Ready, Computer online                                        | 3.7 / 9.1 (non-text ≥ 3)                  |
| `status-busy`       | `oklch(0.65 0.13 70)`   | `oklch(0.8 0.13 75)`   | Dot: Preparing, Starting                                           | 3.3 / 10.4                                |
| `status-failed`     | `= destructive`         | `= destructive`        | Dot: Failed                                                        | 4.8 / —                                   |
| `status-idle`       | `oklch(0.708 0 0)`      | `oklch(0.556 0 0)`     | Hollow ring: Stopped, offline, unknown                             | —                                         |
| `failed-foreground` | `oklch(0.52 0.2 27)`    | `oklch(0.76 0.12 22)`  | Every failure word: "Failed", why, field errors, "Delete instance" | 6.1 / 8.8 (5.6 / 7.9 on `failed-surface`) |
| `failed-surface`    | `oklch(0.975 0.015 27)` | `oklch(0.21 0.035 25)` | The Failed card, the refresh-failed banner                         | —                                         |
| `failed-border`     | `oklch(0.9 0.05 27)`    | `oklch(0.33 0.07 25)`  | Their 1px inset ring                                               | —                                         |
| `stale-surface`     | `oklch(0.97 0.012 85)`  | `oklch(0.21 0.02 80)`  | Offline / last-copy banner                                         | —                                         |
| `stale-foreground`  | `oklch(0.45 0.05 75)`   | `oklch(0.82 0.06 80)`  | Its text and icon; Docker warning                                  | 6.9 / 10.1 on `stale-surface`             |
| `underlay-dim`      | `0.10`                  | `0.35`                 | Max black over the screen below during back                        | —                                         |
| `drawer-dim`        | `0.45`                  | `0.55`                 | Max black scrim under Chats / sheets (docs' 0.45)                  | —                                         |

`destructive` as text fails 4.5:1 on the Failed tint; that is why
`failed-foreground` exists. Never write failure text in `text-destructive`.

```
What color is this?
 ├── Something failed (an Instance, a refresh, a field)?
 │    ├── a dot → bg-status-failed
 │    ├── words → text-failed-foreground
 │    └── a block of it → bg-failed-surface + ring failed-border
 ├── Is it a live status dot?
 │    ├── Ready / online → bg-status-ready
 │    ├── Preparing / Starting → bg-status-busy (breathes, §5)
 │    └── Stopped / offline / unknown → ring status-idle, no fill
 ├── Is it a last copy shown while offline? → bg-stale-surface text-stale-foreground
 └── Anything else → a neutral from the first table
```

Status dots of an offline Computer's Instances are the last known tone at
45% opacity: never green, because nobody knows.

### 2.3 Type

Inter for words, JetBrains Mono for identifiers; both already in
`@kestack/web-platform/ui/fonts.css`. Roles from
`foundations/type/type.ts`, plus two Connect utilities in `styles.css`
(`@utility text-screen { … }`), since the App needs a large title and a bar
title and the scale has neither:

| Role                | Size / leading / weight / tracking | Use                                                                         |
| ------------------- | ---------------------------------- | --------------------------------------------------------------------------- |
| `text-caption`      | 13 / 18 / 400                      | Status lines, hints, timestamps, `plugin/instance` chips (with `font-mono`) |
| `text-label`        | 14 / 20 / 500                      | Row titles, buttons, field labels, legends                                  |
| `text-body`         | 16 / 24 / 400                      | Messages, to-dos, dialog prose, every input                                 |
| `text-lede`         | 20 / 28 / 400                      | Sheet titles come from `DrawerTitle`; nothing else                          |
| `text-screen` (new) | 28 / 34 / 600 / −0.015em           | The large title, one per screen, `text-wrap: balance`                       |
| `text-bar` (new)    | 16 / 22 / 600                      | Nav bar title, Chats heading                                                |
| `text-title`        | 36 / 42 / 600                      | Only the signed-out and first-Computer screens                              |

- `tabular-nums` on every time, count, version and "N left".
- Logs: `font-mono text-caption` at 12px line-height 18 is the one exception
  to the scale, as code; `white-space: pre-wrap`, never horizontal scroll
  (a sideways scroller fights the back swipe).
- Paths break at `/`: put `<wbr>` after each slash; never `break-all`.
- Never `uppercase` section labels; they are `text-caption text-muted-foreground`.

### 2.4 Space, size, radius, depth

| What        | Value                                                                                                                                                                                                                                     |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Grid        | 4px                                                                                                                                                                                                                                       |
| Page gutter | 16px (`px-4`); content `max-w-3xl` centered                                                                                                                                                                                               |
| Nav bar     | 52px + `env(safe-area-inset-top)`; 3 columns `minmax(88px,1fr) auto minmax(88px,1fr)`                                                                                                                                                     |
| Bottom dock | `py-2.5` + `env(safe-area-inset-bottom)`; hairline top border                                                                                                                                                                             |
| Section gap | 28px (`mt-7`); section label → list 6px                                                                                                                                                                                                   |
| Row         | min 56px two-line, 44px one-line; `px-4 py-2.5`; divider inset to where its text starts (16px, or 36px after a dot)                                                                                                                       |
| Targets     | 44×44 minimum (`pointer-fine:` may tighten components; never Connect's rows)                                                                                                                                                              |
| Radius      | Components own theirs (`--radius` 6px). Banners and choice cards `rounded-xl` (8px). The status card `rounded-3xl` (13px). Composer `rounded-3xl` with `p-1.5`, its send button `rounded-lg` (13 − 6 ≈ 7).                                |
| Borders     | Hairline: `1px`, `0.5px` at `min-resolution: 2dppx` (`--hairline`). Lists are flat: no cards around rows.                                                                                                                                 |
| Shadows     | Only on what floats: sheet `--elevation-sheet`, Chats drawer `16px 0 48px -12px oklch(0 0 0/.45)` (docs' own), a screen moving back `--elevation-edge`. Dark: each collapses to a 1px `oklch(1 0 0/.09)` ring. One depth cue per surface. |

## 3. Components

### 3.1 Reuse, don't redraw

| Need                          | Import                                                                                                             | Notes                                                                                                  |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| Buttons                       | `@kestack/web-platform/ui/components/button`                                                                       | Variants `primary`, `secondary`, `ghost`, `destructive`; sizes `default`, `icon`. Nothing else exists. |
| Bottom sheet / desktop dialog | `…/components/drawer` (`Drawer*`)                                                                                  | Add Instance, MCPs, New chat, Instance picker                                                          |
| Short question                | `…/components/dialog` (no `phone`)                                                                                 | Delete instance, Clear saved data                                                                      |
| Fields                        | `…/components/field` (`Field`, `FieldLabel`, `FieldDescription`, `FieldError`, `FieldSet`, `FieldLegend`, `Label`) |                                                                                                        |
| Text inputs                   | `…/components/input` (`Input`, `Textarea`, `InputGroup`)                                                           | 16px on touch already                                                                                  |
| One of a few                  | `…/components/radio-group`                                                                                         | Plugin, Runner, "Run Claude Code on"                                                                   |
| Many of a few                 | `…/components/checkbox` (`CheckboxGroup`)                                                                          | MCP picker, to-do done                                                                                 |
| Theme switch                  | `…/components/tabs` `variant="pill"`                                                                               | Settings → Appearance                                                                                  |
| Row actions                   | `…/components/menu`                                                                                                | Computer `⋯`: Rename, Remove                                                                           |
| Loading / empty / outdated    | `…/components/skeleton`, `spinner`, `empty`, `badge` (`outline`)                                                   |                                                                                                        |
| Undo after delete             | `…/components/toast` (one `Toaster` at the root)                                                                   | To-do removed → Undo, 6s                                                                               |
| Theme                         | `createTheme` from `@kestack/web-platform/ui/foundations`                                                          | Already in `app/view/theme.tsx`; add `'system'`                                                        |
| Accounts                      | `AccountSwitcherView` from `@kestack/web-platform/recipes/account-switcher`                                        | In Settings, not the header                                                                            |
| Swipe a to-do away            | `SwipeRow` from `@kestack/web-platform/recipes/swipe-row`                                                          | `direction="left"` only                                                                                |
| Keyboard over composer (iOS)  | `useKeyboardOver`, `useVisibleViewport` from `@kestack/web-platform/recipes/touch-layers`                          | Lifts Bot's composer and Todos' dock                                                                   |
| Online, storage               | `useOnline`, `useStoragePersistence` from `@kestack/web-platform/pwa`                                              | Ask for persistent storage after the first save                                                        |
| Gestures                      | `GestureProvider`, `GestureZone`, `useSwipe`, `useSidebar` from `@kestack/use-gesture`                             | One provider at the Device root                                                                        |
| Local storage                 | `IDB` from `@kestack/std-toolkit/db/idb`                                                                           | Already opens the `connect` database in `start.tsx`                                                    |

**Lift one thing.** The docs sidebar's rail (`apps/docs/src/client/components/sidebar.tsx`:
section heading, mono path under it, items on a 1px line, a 2px bar that
slides to the current item at 250ms `cubic-bezier(0.23,1,0.32,1)`) and its
phone drawer (`mobile-nav.tsx`: `useSidebar`, scrim 0→0.45, `inert` while
shut, Esc, focus to close) are needed by Bot too. Two users means it joins
web-platform: make `@kestack/web-platform/ui/blocks/sidebar` with `Sidebar`
(a column from `md`, a `useSidebar` drawer below), `SidebarSection`
(`title`, `path`) and `SidebarLink` (`current`), then use it in Bot and move
the docs onto it. Don't copy the docs files into Connect.

### 3.2 New in Connect (`apps/connect/cloud/src/app/view/shared/`)

**`StatusDot`** `tone: 'ready' | 'busy' | 'failed' | 'idle'`, `stale?: boolean`.
8px circle, 10px in the status card and bar. `aria-hidden`: the words
beside it carry the meaning. Use it for any Instance or Computer state; use
a `Badge` for a label that is not live (Outdated).

```tsx
// Correct
<StatusDot tone="busy" /> <span>Starting: Installing Claude Code 2.1…</span>
// Incorrect: color alone, and a Badge for a live state
<Badge variant="primary">Starting</Badge>
```

**`InstanceChip`** a dot and `plugin/instance` in `font-mono text-caption`.
Read, never pressed: inside a Computer row the row is the target.

**`StaleBanner`** `savedAt`, `who` (`'device' | Computer name`). `role="status"`,
`wifi-off` icon, stale tokens, `rounded-xl`, one sentence (copy §7). Sits
first under the large title. A refresh that failed while online is the
`FailedBanner` variant with a `Retry` text button.

**`StackScreen`** the screen frame: nav bar (back, title, end slot), the
scroller, an optional dock. Owns the back swipe (§4) and the large title
that hands over to the bar title once scrolled past (title fades in 150ms,
hairline appears when anything is under the bar).

**`Dock`** the bottom bar holding the screen's one primary action and, when
it is disabled, the reason under it (`text-caption text-muted-foreground`,
centered).

**`Freshness`** formats `savedAt` relative to now: `now` (< 60s), `4 min ago`,
`3 h ago`, `yesterday`, `Mon`, `12 Nov`, with a no-break space between number and unit so they never wrap apart. Updates every 30s, `tabular-nums`.

## 4. Navigation and gestures

### 4.1 Map

```
/                         Home: Plugins, then Computers
├─ /computers/:id         Computer: its Plugins and Instances      [+ Add instance sheet]
│  └─ /computers/:id/plugins/:plugin/:instance   Status Page          [Delete dialog]
├─ /plugins/todos[?i=:computer/:instance]        Todos               [Instance picker sheet]
├─ /plugins/bot                                  Bot (Chats + chat)  [New chat, MCPs sheets]
└─ /settings              Account, Appearance, This phone
```

The Status Page route gains `:instance` (today it is `/:id/plugins/:name`).
Sheets are not routes: each is one step.

**The stack.** The App keeps the screens visited, at most 5, in memory, and
draws the one under the top as an `inert` underlay. Back pops the stack
(and `history.back()`); a cold deep link builds the stack from the route's
ancestors as the map shows. The Router must be able to render the previous
Page under the current one; if Kabuki's Router can't, add that to Kabuki,
don't fake it with a screenshot. Android's system back and the browser's
back button pop with the same animation from rest.

### 4.2 Back swipe (every stacked screen; not Home)

| Phase   | Rule                                                                                                                                                                                                                                                                                                               |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Where   | One finger, starting anywhere on the screen; the 24px left edge is guarded (`guardsEdge: 'left'`) so Safari's own back never runs as well.                                                                                                                                                                         |
| Start   | Direction read at the first `touchmove` (use-gesture). Horizontal and rightward: the App takes it. Anything else: the browser scrolls and the swipe never starts. A finger on an input, textarea or `data-zone-gesture="disabled"` never starts one. An inner element that can still scroll right keeps the touch. |
| Track   | Top screen `x = offset` (1:1). Underlay `x = -25% × (1 − p)`, `p = x / width`. Underlay dim `underlay-dim × (1 − p)`. Top screen shows `--elevation-edge` only while `x > 0`. Pulled left of 0: capped tension `d / (1.5 +                                                                                         | d   | / 16)`, at most 16px. |
| Release | Velocity over the last 100ms; 0 if the finger rested 90ms. `projected = offset + velocity × 0.15s`. **Commit** when `projected ≥ 50% width` OR `velocity ≥ 500 px/s`, AND velocity > −100 px/s, AND the finger didn't come back more than 10px from its furthest point. Otherwise cancel.                          |
| Settle  | Commit: spring `visualDuration 0.28, bounce 0`, seeded with the release velocity, to `x = width`, then pop. Cancel: spring `visualDuration 0.2, bounce 0`, seeded, to 0. A new touch mid-spring grabs it where it is.                                                                                              |
| After   | Clicks are swallowed for 300ms after a swipe, so the release never presses a row.                                                                                                                                                                                                                                  |
| Off     | Home; while a sheet or dialog is open; in Bot on a phone (Bot's right swipe opens Chats).                                                                                                                                                                                                                          |

Build it on `useSwipe({ direction: 'right', fingers: 1, commit: { velocity: 500 } })`
and decide in both `onCommit` and `onCancel` from `release.projected`
and `release.velocity`, since `useSwipe` alone commits on raw distance.
`useSwipe` doesn't track the pull-back; keep the furthest `offset` from its
`offset` MotionValue, or add a `reversal: 10` option to it.

Today's `page-swipe.tsx` fails all of this: the page moves at 0.4× the
finger, nothing is under it, 80px commits, swipe left goes _forward_, and
it springs back to 0 while the route changes. Delete it and
`plugins/bot/src/ui/actor-bot/view/panel-swipe.tsx` (same faults at 0.5×,
plus a hidden swipe-left-opens-last-chat).

### 4.3 Bot's Chats drawer (phone, < 768px)

`Sidebar` from §3.1, which is `useSidebar({ side: 'left', width: min(304, 0.85 × viewport) })`:

| Phase     | Rule                                                                                                                                                                                                             |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Open      | Swipe right from anywhere on the chat (not the composer). Panel `x` follows 1:1 from `−width`; scrim opacity `drawer-dim × p`. Or tap the `panel-left` button.                                                   |
| Close     | Swipe left anywhere (panel or scrim), tap the scrim, Esc, pick a chat, or New chat.                                                                                                                              |
| Release   | `projected = offset + velocity × 0.15s` (use-gesture's). Opens if it would end ≥ 30% open; while open, closes if it would end < 70% open.                                                                        |
| Settle    | `useSidebar`'s own springs: open `visualDuration 0.13`, close `0.10`, bounce 0, seeded with velocity. Reduced motion: jumps.                                                                                     |
| Past open | Pulling right beyond fully open stretches with capped tension, at most 16px; the panel's background extends 40px off its left edge so no gap shows. `useSidebar` stops dead today: add a `stretch` option to it. |
| A11y      | `role="dialog" aria-modal` while open, `inert` while shut, focus moves to the current chat on open and back to the `panel-left` button on close.                                                                 |

From 768px Chats is a persistent 272px column with a hairline right
border, and the swipe is off; there a right swipe on a touch screen is the
back swipe.

### 4.4 Sheets

`Drawer` as web-platform draws it. Swipe down from its handle or header
(or anywhere once its body is scrolled to the top): dismiss past 80px or
500 px/s (`SWIPE_DISMISS`). Up past open: capped tension, ≤ 20px, with its
background extended below so no gap shows (add this to web-platform's
Drawer if it stops dead). On anything but a touch screen up to 640px it is
a centered dialog.

### 4.5 Rows

- Press shows `bg-accent` after 100ms on touch (so a scroll doesn't light
  rows up) and acts on click; a scroll cancels it.
- To-do rows swipe left to delete (`SwipeRow`, commits at 40% width or
  650 px/s), with Undo in a toast. The `×` button stays visible: a gesture
  is never the only way.
- Nothing else swipes sideways. No carousels, no swipeable tabs, no
  horizontal scrollers inside a stacked screen.

### 4.6 `touch-action`

`touch-action` is read only up to the nearest scroller, so `pan-y` on the
screen alone does nothing for what is inside its scroll area. The
`GestureZone` handles this by deciding at the first `touchmove`; don't add
`touch-action: none` anywhere, and don't wrap a scroller in a second zone.

## 5. Motion

| What                              | How                                                                                                                                                |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Push a screen                     | Top from `x = 100%` to 0, underlay 0 → −25%, dim 0 → `underlay-dim`, 350ms `ease-out` `cubic-bezier(0.32,0.72,0,1)` (web-platform's Page duration) |
| Pop (button, system back)         | The commit spring from rest, 0.28                                                                                                                  |
| Gestures                          | §4 springs; always seeded with release velocity; never bounce                                                                                      |
| Sheet in / out                    | 250ms / 200ms `ease-out`, scrim with it                                                                                                            |
| Dialog                            | Web-platform's own                                                                                                                                 |
| Row press, button press           | 150ms; buttons `scale(0.97)` (Button already does)                                                                                                 |
| Rail bar to current chat          | 250ms `cubic-bezier(0.23,1,0.32,1)`, appears in place the first time                                                                               |
| Bar title, hairline               | 150ms opacity                                                                                                                                      |
| Busy dot                          | Opacity 1 → 0.35 → 1, 1.6s `ease-in-out`, infinite; the only loop in the App                                                                       |
| Status changes (Starting → Ready) | No animation: the dot and words swap                                                                                                               |
| Lists loading in, to-do added     | No animation                                                                                                                                       |

Reduced motion: every slide becomes a 150ms opacity crossfade; drawers and
sheets jump; the busy dot stops breathing (solid). Keyboard-driven moves
never animate.

## 6. Offline and freshness

Each screen's model is saved to IndexedDB per Account on every successful
load (`connect` database, a store per screen: `home`, `computer:<id>`,
`instance:<id>/<plugin>/<name>`, `todos:<id>/<instance>`, `chats:<id>/<instance>`,
`chat:<id>/<instance>/<chat>`, the last 200 lines of each log). Open = read
the store, paint, then refresh.

|                                              | Device offline (no network, or Cloud unreachable)              | Computer unreachable (not Reachable)                     |
| -------------------------------------------- | -------------------------------------------------------------- | -------------------------------------------------------- |
| Show                                         | Last copy + `StaleBanner`, "Online" becomes "Online 4 min ago" | Last copy + banner on its screens; its dots hollow-stale |
| Add / Delete / Stop / Start Instance (Cloud) | Disabled: "You’re offline. … needs Connect Cloud."             | **Allowed**: "applies when it’s back"                    |
| Restart, live log (Computer API)             | Disabled                                                       | Disabled: "Restart and the log need it online."          |
| Plugin writes (add to-do, send message)      | Disabled                                                       | Disabled                                                 |

Writes are never queued: an Instance keeps its own data and a queued write
could land on a different state than the one shown.

| Screen      | Empty                                                     | Loading (nothing saved) | Error                                                                                              |
| ----------- | --------------------------------------------------------- | ----------------------- | -------------------------------------------------------------------------------------------------- |
| Home        | No Computer: setup steps + "Waiting for your Computer…"   | Skeleton rows           | Last copy + FailedBanner "Couldn’t refresh your Computers." Retry                                  |
| Computer    | Plugin with no Instance: "Not running on X" + `ghost` Add | Skeleton                | Unknown id: "You have no Computer X." + link Home                                                  |
| Status Page | —                                                         | Skeleton card           | Gone: "X has no Instance called y any more."                                                       |
| Todos       | "Nothing to do" + where they’re kept                      | 3 skeleton rows         | Instance not Ready: notice + "See what’s wrong" → Status Page; write failed: inline under the dock |
| Bot         | No bot Instance: Empty + "Add bot on a Computer" → Home   | Skeleton rail rows      | Chat gone: "This chat isn’t on X any more. Chats live in its memory, so they go when it restarts." |

## 7. Screens

Every screen: `StackScreen`, `background`, a `max-w-3xl` column. Phone
screenshots are 390×844 in `/tmp/connect-design/shots/`.

### Home `/`

Bar: "Connect" (`text-bar`, 17px) left, avatar button → Settings right. No
large title. **Plugins** section: a row per Plugin with a UI: 36px glyph
tile (`bg-muted`, Lucide `list-checks` / `message-square`), name, "4
Instances on 3 Computers · 1 failed" (failure words in
`failed-foreground`). **Computers** section: a row per Computer: name
(`text-label`), right-aligned dot + "Online" / "Seen 3 h ago", then its
`InstanceChip`s wrapping, then one failure line if any Instance Failed.
`Outdated` Badge after the name when `ke-connect` is too old. Signed out:
today's `SignedOut`.

### Computer `/computers/:id`

Bar: back "Connect", `⋯` Menu (Rename, Remove Computer). Large title: the
name; under it a status line: dot, "Online", `ke-connect 0.14.0` mono,
"Docker running" / "Docker not available". A section per Catalog Plugin:
name (`text-label`, foreground), its `about` in caption, then its Instances:
dot, name mono, Runner caption, right "Ready" or the Starting/Failed line
under the name in caption. Dock: `primary` "Add instance".

### Add instance (Drawer over Computer)

Title "Add an instance"; description "On Ada-MacBook. It starts a few
seconds after you add it." (offline Computer: "It starts when X is back.").
Fields, 24px apart:

1. **Plugin**: RadioGroup cards, name + about. Defaults to the Plugin whose
   section's Add was tapped, else the first.
2. **Name**: `Input` mono, `autocapitalize="none" autocorrect="off"
   spellcheck={false} autocomplete="off" enterKeyHint="done"`, max 40.
   Prefilled `default` if that Plugin has none here. Hint: "Lowercase
   letters, digits and dashes. A name you deleted before brings its data
   back." Validate on blur and submit, then on change once wrong:
   - not `^[a-z0-9-]+$` → "Use lowercase letters, digits and dashes, like `work`." (the suggestion is the input lowercased, other runs → `-`)
   - taken → "Todos already has an Instance called `work` on Ada-MacBook."
3. **Runner**: RadioGroup: Process "Runs with node on X. Quickest to
   start." / Docker "A fresh container on every start, with its data folder
   mounted in." When the Computer reports Docker missing, Docker stays
   pickable with a `stale-foreground` line: "Docker isn’t running on X.
   This Instance fails until it is." Unknown (offline): "X is offline, so
   we can’t tell if it has Docker."

Submit `primary` "Add instance", full width in the sheet footer; pending
shows Button's spinner; it closes on success and the new row appears with
a busy dot. Desktop autofocuses Name; touch never does.

### Status Page `/computers/:id/plugins/:plugin/:instance`

Bar: back to the Computer, title the instance name (after scroll). Large
title: the name in mono, caption "Todos on Ada-MacBook". Then the **status
card** (`rounded-3xl`, 16px padding, 1px border ring), one per state:

| State            | Card                                                                                                                                                                                                                                                                                  | Actions                                              |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Preparing        | busy dot, "Preparing", mono line "Downloading Release 6f2aa8a"                                                                                                                                                                                                                        | —                                                    |
| Starting         | busy dot, "Starting", the Plugin's line in mono, "It has a minute to be ready, or it fails and waits for you."                                                                                                                                                                        | —                                                    |
| Ready            | ready dot, "Ready", "Running since 09:41 under Docker."                                                                                                                                                                                                                               | `primary` "Open Todos" (only if the Plugin has a UI) |
| Failed           | failed surface, "Failed" + **why** in bold + what to do (Docker: "Start Docker on X, then restart. Or change it to the Process Runner."; minConnect: "Needs ke-connect 0.15.0. Run `npx ke-connect@latest` on X."), "It stays stopped until you restart it or a new Release arrives." | `primary` "Restart"                                  |
| Stopped          | idle ring, "Stopped", "You stopped it. Its data is kept."                                                                                                                                                                                                                             | `primary` "Start"                                    |
| Computer offline | idle ring, "Unknown right now", "Last known Ready, 3 h ago."                                                                                                                                                                                                                          | —                                                    |

Under the card (Ready): `secondary` Restart and Stop side by side.
**Details**: Runner, Release (short hash mono + "latest" / "updating"),
Data (full path, mono, `<wbr>` at slashes, copy button). **Log**: newest
last, auto-scrolled to the end, `max-h-72`, `Copy` ghost button; error
lines in `failed-foreground`; "Nothing logged yet." when empty. Last:
`ghost` "Delete instance" in `failed-foreground` with the hint "Deleting
stops it and keeps its data. Add an Instance called `work` again to get it
back." It opens a Dialog: title "Delete `work`?", body "It stops on
Ada-MacBook. Its data stays there, in `<path>`. Add an Instance called
`work` again to get it back.", buttons `secondary` "Keep it", `destructive`
"Delete instance" (primary last, stacked on a phone).

### Todos `/plugins/todos`

Bar: back "Connect"; center the **instance switch**: instance name mono +
chevron, Computer name under it, one button → Drawer "Show to-dos from"
(Instances grouped by Computer, dot + state, check on the current; the
pick is remembered per Device in IndexedDB); end: the Instance's dot as a
44px button → its Status Page. List: Checkbox + title in one `Label` row
(52px), `×` ghost icon at the end, done items `muted-foreground` with
line-through in `border` color; "3 left" caption under. Dock: `Input`
"Add a to-do" + `primary` "Add"; Enter submits; it clears only once the
Instance confirms. `?i=` from "Open Todos" preselects.

### Bot `/plugins/bot`

Phone: the chat full screen. Bar: `panel-left` icon (aria "Chats") left,
chat title (`text-bar`, truncated) with "Ada-MacBook · 2 MCPs" under it,
`sliders-horizontal` (aria "Change MCPs") right. Thread: user messages in a
`bg-muted` bubble right-aligned, max 85%, radius 18/18/6/18; Claude's
answers full width, no bubble; tool calls as `font-mono text-caption`
lines with a `status-ready` ✓ (or failed ✗), and for an MCP tool the
Instance it ran on right-aligned ("Ada-MacBook / work"). Composer: §2.4
radii, `Textarea` 16px, Enter sends on a mouse, newline on touch, ⌘/Ctrl+
Enter always sends; while answering, the send button becomes Stop.

**Chats** (drawer / column): header "Chats" + `square-pen` "New chat". A
`SidebarSection` per bot Instance: dot + Computer name, mono path
`ada-macbook/bot/default` (`· starting` / `· offline, seen 3 h ago` when
not Ready); its chats on the rail with relative time; the current marked by
the bar. An Instance not Ready: "Its chats show once it’s ready." Offline:
its chats from the last copy, read-only. Footer: "‹ Connect" back link and
the avatar.

**New chat** (Drawer): "Run Claude Code on" RadioGroup of bot Instances
(not Ready ones disabled with their status), then the MCP checkboxes,
`primary` "Start chat". **MCPs** (Drawer): grouped by Plugin (legend +
about), a row per Instance with an MCP ("Ada-MacBook / work"); unavailable
ones disabled with why ("Failed: Docker is not available", "old-thinkpad is
offline, seen 3 h ago"). `primary` "Save MCPs".

### Settings `/settings`

Large title "Settings". **Account**: avatar, name, email; "Switch account"
(the account-switcher recipe); "Sign out". **Appearance**: Tabs pill
System / Light / Dark, "Set for this phone only." **Saved on this phone**:
size and freshness, `ghost` "Clear saved data" → Dialog, hint "Your
Computers keep their own data. This only clears the copy this phone shows
when it’s offline." Version in mono at the foot.

## 8. Copy

Sentence case, curly quotes, `…` not `...`, names of things exactly as
CONTEXT.md capitalizes them (Computer, Instance, Runner).

| Moment                     | Words                                                                                                                             |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Device offline banner      | You’re offline. Showing what this phone saved **4 min ago**.                                                                      |
| Computer offline banner    | old-thinkpad is offline. This is its last report, from **3 h ago**. Changes you make here apply when it’s back.                   |
| Offline Todos              | old-thinkpad is offline. These are the to-dos it had **3 h ago**. / under the dock: You can add to-dos once old-thinkpad is back. |
| Refresh failed             | Couldn’t refresh your Computers. Showing what was saved 2 min ago. **Retry**                                                      |
| Add disabled offline       | You’re offline. Adding an Instance needs Connect Cloud.                                                                           |
| Failed, Docker             | **Docker is not available.** Start Docker on studio-mini, then restart. Or change it to the Process Runner.                       |
| Failed, timeout            | **It wasn’t ready within a minute.** The log shows how far it got.                                                                |
| Failed, exited             | **It stopped on its own** (exit code 1). The log shows why.                                                                       |
| Not Ready in a Plugin UI   | Todos isn’t running on studio-mini. Failed: Docker is not available. **See what’s wrong**                                         |
| Empty Todos                | Nothing to do. To-dos you add here are kept on Ada-MacBook, in `work`.                                                            |
| Waiting for first Computer | Waiting for your Computer…                                                                                                        |

Never: "Oops", "Something went wrong", "Error:", exclamation marks, emoji.

## 9. Platform baseline

`document()` head: `viewport` with `viewport-fit=cover,
interactive-widget=resizes-content`; `theme-color` per scheme
(`#ffffff`, `#0a0a0a`), updated from `useTheme` when the user picks one;
`color-scheme: light dark`. Global CSS: `-webkit-tap-highlight-color:
transparent`, `overscroll-behavior: none` on `html` and `contain` on every
scroller, `touch-manipulation` and `select-none` on controls (never on
content), `antialiased` once on `body`, `font-synthesis: none`. The shell
is `h-dvh`. Test on a real iPhone, installed and in Safari, and a real
Android before calling a gesture done: emulation shows none of §4.
