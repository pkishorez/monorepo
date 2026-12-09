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

## 1. The rules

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
6. **Swipe right opens the drawer, everywhere below 768px.** It shows the
   rail and the current entry's Nested Panel under the Page; swipe left, a
   tap on the Page or following a link shuts it. A swipe a Page wants for
   itself, such as a row that swipes, stays the Page's. There is no back
   swipe and no swipe forward.
7. **Decide on distance OR velocity, seeded springs, no bounce** (§5
   numbers). A release that rested 90ms is placed, not thrown.
8. **Thumb first, then the pointer.** 44px targets, 16px input text, the
   screen's one primary action in the bottom dock, `env(safe-area-inset-*)`
   on every edge bar, `100dvh` never `100vh`, hover only through
   Tailwind's `hover:`. Under a mouse (`pointer-fine:`) rows tighten to the
   numbers in §2.4; from 768px the frame changes (§10), the screens don't.
9. **Mono is for code, and only code.** `font-mono` is for text a person
   copies into a terminal or reads as program output: commands to copy,
   logs, and code in Markdown. Everything else is Inter: Instance names,
   `plugin/instance`, paths, hashes, versions, tool calls, typed names.
   Weight, color and `tabular-nums` set an identifier apart, never a
   second face. An app never picks a font of its own.
10. **Delete keeps data, and every delete says so.** Deleting an Instance
    names the folder its data stays in and how to get it back.
11. **One frame, every width.** The App is built from web-platform's
    Page, Header and Tab Bar blocks: the
    rail, the current entry's Nested Panel, and the Page; side by side from
    768px, a drawer under the Page below it
    ([ADR 0028](../docs/adr/0028-the-app-is-a-rail-a-nested-panel-and-a-page.md)).
    A screen never writes `md:` or `lg:` to change its frame; inside a Page,
    layout follows the Page's own width (`@…/page:`).
12. **Say a thing once.** A fact already on screen is not said again: no
    "step 6 of 8" beside a list of the 8 steps, no heading that repeats
    its tab, no "Online" over a list of what a Computer holds. Where a
    state isn't the subject of the screen, the normal one is quiet and only
    what differs gets words.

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
`foundations/type/type.ts`. `text-screen` and `text-bar` are web-platform
roles now (they were Connect utilities in `styles.css`), so `cn` knows them
as sizes and every app built on web-platform has them:

| Role           | Size / leading / weight / tracking | Use                                                                  |
| -------------- | ---------------------------------- | -------------------------------------------------------------------- |
| `text-caption` | 13 / 18 / 400                      | Status lines, hints, timestamps, `plugin/instance` chips             |
| `text-label`   | 14 / 20 / 500                      | Buttons, field labels, legends; row titles use `ListTitle`           |
| `text-body`    | 16 / 24 / 400                      | Messages, to-dos, dialog prose, every input                          |
| `text-lede`    | 20 / 28 / 400                      | Sheet titles come from `DrawerTitle`; nothing else                   |
| `text-screen`  | 28 / 34 / 600 / −0.015em           | The large title, one per screen, `text-wrap: balance`                |
| `text-bar`     | 16 / 22 / 600                      | Bar and header titles, column titles, Chats heading                  |
| bar subtitle   | 12 / 16 / 400, muted               | The line under a bar title only (`BAR_SUBTITLE_CLASS`); nowhere else |
| `text-title`   | 36 / 42 / 600                      | Only the signed-out and first-Computer screens                       |

- `tabular-nums` on every time, count, version and "N left".
- Logs: `font-mono text-caption` at 12px line-height 18 is the one exception
  to the scale, as code; `white-space: pre-wrap`, never horizontal scroll
  (a sideways scroller fights the back swipe).
- Paths break at `/`: put `<wbr>` after each slash; never `break-all`.
- Never `uppercase` section labels; they are `text-caption font-medium text-muted-foreground`,
  one style for every section header in the App and its Plugins.
- Nothing below 12px except the log. Instance names in rows are
  `ListTitle`, like every row title.
- A caption joins facts with `·` (the dot `aria-hidden`), at most three
  facts. A fourth is cut or goes to the screen it belongs to.
- A title that loads late keeps its height: its box is the final height
  before the words come (§7 Video).

### 2.4 Space, size, radius, depth

| What        | Value                                                                                                                                                                                                                                                                                                                  |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Grid        | 4px. The steps in use: 4 (a title and its caption), 8 (a section header and its list; parts of one thing), 12 (inside a row: leading and text), 16 (the gutter; blocks inside a section), 28 (between sections, and from the title block to the first section), 24 + safe area (under the last thing)                  |
| Page gutter | 16px (`px-4`) up to a 48rem-wide screen, 32px (`px-8`) from 48rem, read from the screen's container, not the viewport. Content `max-w-3xl` centered; the bar's row has the same `max-w-3xl` and gutter, so its edges are the content's edges                                                                           |
| Nav bar     | 52px + `env(safe-area-inset-top)`; the row has the content's `max-w-3xl` and a padding of the gutter minus 12px (4px, then 20px), and each edge button brings the rest: the back chevron's point and the end icon's edge both land on the gutter (§3.2)                                                                |
| Bottom dock | `py-2.5` + `env(safe-area-inset-bottom)`; hairline top border; its inner row is the content's own frame (`max-w-3xl` and the same gutter), so the button's edges are the text's edges. Its button never takes `w-full`: the dock stretches it                                                                          |
| Section gap | 28px (`mt-7`); section header → list 8px (`pb-2`)                                                                                                                                                                                                                                                                      |
| Row         | Touch: one-line min 44px, two-line min 56px, `px-4 py-2.5`. `pointer-fine:` one-line min 40px, two-line min 48px, `py-2`. Divider inset to where its text starts: 16 (none), 36 (after a dot), 48 (after a checkbox), 64 (after a 36px glyph), 124 (after a 96px thumb); none above the first row, none under the last |
| Dot         | A dot sits in a box as tall as the first line beside it, so it centers on that line however many lines follow: `flex h-5 items-center` beside `text-label`, `h-[18px]` beside `text-caption`, `h-6` beside `text-body`; the row is `items-start`                                                                       |
| Targets     | 44×44 under a thumb. Under a mouse a row may be 40px tall and an icon button 36×36 (`pointer-fine:`), never less. The relaxed rule replaces "never tighten Connect's rows": thumbs still get 44                                                                                                                        |
| Radius      | Components own theirs (`--radius` 6px). Banners and choice cards `rounded-xl` (8px). The status card `rounded-3xl` (13px). Composer `rounded-3xl` with `p-1.5`, its send button `rounded-lg` (13 − 6 ≈ 7).                                                                                                             |
| Borders     | Hairline: `1px`, `0.5px` at `min-resolution: 2dppx` (`--hairline`). Lists are flat: no cards around rows.                                                                                                                                                                                                              |
| Shadows     | Only on what floats: sheet `--elevation-sheet`, Chats drawer `16px 0 48px -12px oklch(0 0 0/.45)` (docs' own), a screen moving back `--elevation-edge`. Dark: each collapses to a 1px `oklch(1 0 0/.09)` ring. One depth cue per surface.                                                                              |

## 3. Components

### 3.1 Reuse, don't redraw

| Need                          | Import                                                                                                             | Notes                                                                                                  |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| Buttons                       | `@kestack/web-platform/ui/components/button`                                                                       | Variants `primary`, `secondary`, `ghost`, `destructive`; sizes `default`, `icon`. Nothing else exists. |
| Bottom sheet / desktop dialog | `…/components/drawer` (`Drawer*`)                                                                                  | Add Instance, Tools, New chat, Instance picker                                                         |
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
| Frame, pages, dock            | `Page`, `Dock` from `…/ui/blocks/page`; `Header` from `…/ui/blocks/header`; `TabBar` from `…/ui/blocks/tab-bar`    | Composed at the Device root (§4.2)                                                                     |
| Sections, lists, rows         | `ListSection`, `List`, `ListItem`, `rowClass`, `ListDot`, `ListChevron` from `…/ui/blocks/list`                    | Replaces `view/shared/rows.tsx`; Plugins use it too                                                    |
| Local storage                 | `IDB` from `@kestack/std-toolkit/db/idb`                                                                           | Already opens the `connect` database in `start.tsx`                                                    |

**Lift one thing.** The docs sidebar's rail (`apps/docs/src/client/components/sidebar.tsx`:
section heading, path under it, items on a 1px line, a 2px bar that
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

**`InstanceChip`** a dot and `plugin/instance` in `text-caption`.
Read, never pressed: inside a Computer row the row is the target.

**`StaleBanner`** `savedAt`, `who` (`'device' | Computer name`). `role="status"`,
`wifi-off` icon, stale tokens, `rounded-xl`, one sentence (copy §7). Sits
first under the large title. A refresh that failed while online is the
`FailedBanner` variant with a `Retry` text button.

**`Page`** the screen frame: a 52px bar (below 768px the `panel-left`
button that opens the drawer, the title, the Page's own buttons), the
scroller, an optional dock. The bar's hairline appears once anything is
under it. It is the `page` container (§10.3).

**`Dock`** the bottom bar holding the screen's one primary action and, when
it is disabled, the reason under it (`text-caption text-muted-foreground`,
centered).

**`Freshness`** formats `savedAt` relative to now: `now` (< 60s), `4 min ago`,
`3 h ago`, `yesterday`, `Mon`, `12 Nov`, with a no-break space between number and unit so they never wrap apart. Updates every 30s, `tabular-nums`.

## 4. Navigation and gestures

### 4.1 Map

Plugins are where the User works; Computers are where they set things up.

```
rail         Nested Panel                          Page
Todos        Instances by Computer                 /plugins/todos           its first Instance
                                                   /plugins/todos/:computer/:name   the to-dos
Bot          chats by Instance        [New chat]   /plugins/bot             its newest chat   [New chat, Tools sheets]
                                                   /plugins/bot/:computer/:name/:chat   the chat
Video        videos by Instance       [New video]  /plugins/video           its first video   [setup, New video]
                                                   /plugins/video/…         a video       [browser sign-in, cut sheets]
Code         sessions                 [New]        /plugins/code            its first Session
                                                   /plugins/code/…          a Session, a Project, its settings
───
🖥 Computers  the Computers, one row each           /computers               Computers, or how to connect the first
                                                   /computers/:id           a Computer      [Add instance sheet]
                                                   /computers/:id/plugins/:plugin/:instance   Status Page [Delete dialog]
⚙ Settings   Account, Appearance, Saved data       /settings/:section       that section
(A) you      the Account menu, opening beside the avatar: switch, add, sign out
```

- A Plugin is lit in the rail while any Computer runs it, and dimmed while
  none does. A dimmed Plugin is still a link: its page is **Add to a
  Computer** (§7), and its Nested Panel says "Not on any Computer yet."
- Picking a Plugin opens its first entry, as its own list shows it first,
  in place of the Plugin's root, so Back never returns to an empty page.
  A Plugin with no entries yet shows its own "start the first one" page.
- `/` is where the App opens: it moves on at once, in place, to the first
  Plugin in use in the rail's order, or to Computers when none is.
- An Instance's Status Page is reached only from its Computer. No list in
  a Plugin, the Thumb Picker or the Computers panel links to one.
- The Thumb Picker holds the rail's entries in its order: each Plugin,
  opening it; Computers, with each Computer under it; Settings, with its
  sections.

Computers, Settings and the Account sit at the rail's foot, the Account
last. The App draws the rail only once an Account is active; until then it
is the Sign-in screen (§7), whatever the route.

Sheets are not routes: each is one step. Every link is a push, and the
browser's back walks the history as it was made.

### 4.2 The drawer (below 768px)

web-platform's `AppShell`, on `useSidebar({ side: 'left', width: 85% of the
screen })`:

| Phase     | Rule                                                                                                                                                          |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Open      | Swipe right from anywhere on the Page; the Page follows 1:1, moving aside, shrinking 4%, rounding its corners and dimming. Or the Page's `panel-left` button. |
| Stay open | Tapping another rail entry: its Nested Panel swaps in.                                                                                                        |
| Close     | Swipe left, tap the Page, Esc, or follow any link in the Nested Panel.                                                                                        |
| Settle    | `useSidebar`'s springs, no bounce, seeded with the finger's velocity; past open it stretches at most 16px. Reduced motion: jumps.                             |
| A11y      | `role="dialog" aria-modal` while open, `inert` while shut, the Page `inert` while open; focus moves to the current row on open.                               |

From 768px there is no drawer and no swipe: the rail, the Nested Panel
(272px) and the Page stand side by side.

### 4.3 The Nested Panel

A 52px header with its title and its "New …" button; its rows under it,
grouped where they have a parent (a Computer, a bot Instance). Its title
shows at once; until its rows are read, their shape shows instead. The
current row's wash slides to it from the one before; the current entry's
bar on the rail does the same.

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
  650 px/s), with Undo in a toast. The `×` button stays visible on touch:
  a gesture is never the only way. Under a mouse there is no swipe; the
  `×` shows on the row's hover and focus, and Delete or Backspace on a
  focused row removes it, with the same Undo.
- Nothing else swipes sideways. No carousels, no swipeable tabs, no
  horizontal scrollers inside a stacked screen.

### 4.6 `touch-action`

`touch-action` is read only up to the nearest scroller, so `pan-y` on the
screen alone does nothing for what is inside its scroll area. The
`GestureZone` handles this by deciding at the first `touchmove`; don't add
`touch-action: none` anywhere, and don't wrap a scroller in a second zone.

## 5. Motion

| What                              | How                                                                                                  |
| --------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Page opened                       | Fades in over 150ms `ease-out`, opacity only; nothing slides                                         |
| Gestures                          | §4 springs; always seeded with release velocity; never bounce                                        |
| Sheet in / out                    | 250ms / 200ms `ease-out`, scrim with it                                                              |
| Dialog                            | Web-platform's own                                                                                   |
| Row press, button press           | 150ms; buttons `scale(0.97)` (Button already does)                                                   |
| Current entry, current row        | The rail's bar and the row's wash slide to it, spring `visualDuration 0.25`, bounce 0                |
| Nested Panel swap                 | The old panel's rows fade out 120ms `ease-in`, the next fade in over 200ms `ease-out`, 8px of travel |
| Bar title, hairline               | 150ms opacity                                                                                        |
| Busy dot                          | Opacity 1 → 0.35 → 1, 1.6s `ease-in-out`, infinite; the only loop in the App                         |
| Status changes (Starting → Ready) | No animation: the dot and words swap                                                                 |
| Lists loading in, to-do added     | No animation                                                                                         |
| Video progress bar                | `transform: scaleX` over 200ms `ease-out`; it never goes backwards                                   |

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
| Computers   | No Computer: setup steps + "Waiting for your Computer…"   | Skeleton rows           | Last copy + FailedBanner "Couldn’t refresh your Computers." Retry                                  |
| Computer    | Plugin with no Instance: "Not running on X" + `ghost` Add | Skeleton                | Unknown id: "You have no Computer X." + link Computers                                             |
| Status Page | —                                                         | Skeleton card           | Gone: "X has no Instance called y any more."                                                       |
| Todos       | "Nothing to do" + where they’re kept                      | 3 skeleton rows         | Instance not Ready: notice + "See what’s wrong" → Status Page; write failed: inline under the dock |
| Bot         | No bot Instance: Add to a Computer                        | Skeleton rail rows      | Chat gone: "This chat isn’t on X any more. Chats live in its memory, so they go when it restarts." |

## 7. Screens

Every screen is a `Page` with a `Header`: a 52px bar with its title and its own
buttons, `background`, a `max-w-3xl` column. No bar has a back button: the
drawer is how you go elsewhere (§4.2). Where a screen below says "back",
"large title" or "column", read the Page's bar and the Nested Panel. Phone
screenshots are 390×844 in `/tmp/connect-design/shots/`.

### Sign in (any route, no Account active)

No rail, no bar: "Connect" (`text-label`) at the top left, then a
`max-w-sm` column centred in the screen. "Sign in to continue"
(`text-title`) and one line on what Connect is. **Signed in on this
browser**, only when the auth server still holds Accounts but none is
active (one whose Sign-in ended): a row per Account, name and email, a
chevron, or a Spinner while it is made active. Then Google's own
"Continue with Google" button, `theme="auto"`, full width; while the page
leaves for Google it stays as it is, and a second press does nothing. Why a
sign-in failed shows under that in `failed-foreground`. Nothing switches to
another Account on its own: the User picks one.

While a first visit waits to hear who is signed in, a Spinner in the middle
of the screen. Offline, "You’re offline. Connect opens once you’re back online." under it
(`text-caption`, muted); the App asks again every few seconds. A returning visit shows the App at once for the Account last
signed in here, and moves to this screen if the auth server says otherwise.

### Computers `/computers`

Title "Computers". A row per Computer: name (`text-label`), right-aligned
dot + "Online" / "Seen 3 h ago", then one caption: "5 Instances" or "4
ready · 1 failed", then one failure line if any Instance Failed.
`Outdated` Badge after the name when `ke-connect` is too old. No Computer
yet: the setup steps and "Waiting for your Computer…".

### Add to a Computer (a Plugin's page, while no Computer runs it)

The Plugin's title in the bar. An Empty: the Plugin's glyph, "Add Video to
a Computer", and what the Plugin is about, from its Release Log. Then
**Your Computers**: a row per Computer, its name and "Online" or
"Offline: starts once it's back", and a `secondary` `sm` "Add" that adds
the Plugin's `default` Instance as a process; a Spinner on the row while
it is added, and why it failed under the list. Added, the Plugin lights
up in the rail and its own page takes this one's place. With no Computer,
a "Connect a Computer" button to Computers.

### Computer `/computers/:id`

Bar: back "Connect", `⋯` Menu (Rename, Remove Computer). Large title: the
name; under it a status line: dot, "Online", `ke-connect 0.14.0`,
"Docker running" / "Docker not available". A section per Catalog Plugin:
its name as a section header (the one header style, §2.3), then its
Instances: dot, name `ListTitle`, right "Ready", or the
Starting/Failed line under the name in caption. The Plugin's `about` and
the Runner are cut here: `about` helps choose a Plugin, so it lives in Add
instance; the Runner is on the Status Page. Dock: `primary` "Add instance".

### Add instance (Drawer over Computer)

Title "Add an instance"; description "On Ada-MacBook. It starts a few
seconds after you add it." (offline Computer: "It starts when X is back.").
Fields, 24px apart:

1. **Plugin**: RadioGroup cards, name + about. Defaults to the Plugin whose
   section's Add was tapped, else the first.
2. **Name**: `Input`, `autocapitalize="none" autocorrect="off"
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
title: the name, caption "Todos on Ada-MacBook". Then the **status
card** (`rounded-3xl`, 16px padding, 1px border ring), one per state:

| State            | Card                                                                                                                                                                                                                                                                                  | Actions                                              |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Preparing        | busy dot, "Preparing", line "Downloading Release 6f2aa8a"                                                                                                                                                                                                                             | —                                                    |
| Starting         | busy dot, "Starting", the Plugin's line, "It has a minute to be ready, or it fails and waits for you."                                                                                                                                                                                | —                                                    |
| Ready            | ready dot, "Ready", "Running since 09:41 under Docker."                                                                                                                                                                                                                               | `primary` "Open Todos" (only if the Plugin has a UI) |
| Failed           | failed surface, "Failed" + **why** in bold + what to do (Docker: "Start Docker on X, then restart. Or change it to the Process Runner."; minConnect: "Needs ke-connect 0.15.0. Run `npx ke-connect@latest` on X."), "It stays stopped until you restart it or a new Release arrives." | `primary` "Restart"                                  |
| Stopped          | idle ring, "Stopped", "You stopped it. Its data is kept."                                                                                                                                                                                                                             | `primary` "Start"                                    |
| Computer offline | idle ring, "Unknown right now", "Last known Ready, 3 h ago."                                                                                                                                                                                                                          | —                                                    |

Under the card (Ready): `secondary` Restart and Stop side by side.
**Details**: Runner, Release (short hash + "latest" / "updating"),
Data (full path, `<wbr>` at slashes, copy button). **Log**: newest
last, auto-scrolled to the end, `max-h-72`, `Copy` ghost button; error
lines in `failed-foreground`; "Nothing logged yet." when empty. Last:
`destructive` "Delete instance" with the hint "Deleting
stops it and keeps its data. Add an Instance called `work` again to get it
back." It opens a Dialog: title "Delete `work`?", body "It stops on
Ada-MacBook. Its data stays there, in `<path>`. Add an Instance called
`work` again to get it back.", buttons `secondary` "Keep it", `destructive`
"Delete instance" (primary last, stacked on a phone).

### Todos `/plugins/todos`

Bar: back "Connect"; center the **instance switch**: instance name +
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
chat title (`text-bar`, truncated) with "Ada-MacBook · Web · 2 MCPs" under it,
`sliders-horizontal` (aria "Change tools") right. Thread: user messages in a
`bg-foreground/7` pill right-aligned, max 80% (36rem), `rounded-[2rem]`,
`text-body`; Claude's answers no bubble, up to 44rem wide, with a ghost
copy Button under a finished one; a turn's answer sits 40px (56px from
`sm`) under its message, the next message 56px (80px) under the answer.
A run of tool calls folds into one muted `text-caption` line with a globe
(web only) or wrench icon, “Searched the web 5 times” or “Read 2 pages and
used 3 tools”, the running tool's own line with a spinner while one runs,
and “· 1 failed” in `failed-foreground`; it opens to the calls as
`text-caption` lines with a ✓ (or failed ✗), and for an MCP tool
the Instance it ran on right-aligned ("Ada-MacBook / work"). A single call
shows as its own line, “Searched the web for “q”” or “Read
example.com/page”. Claude's answers are Markdown, drawn by
the Web Platform's `Markdown` block. Composer: §2.4
radii, `Textarea` 16px, Enter sends on a mouse, newline on touch, ⌘/Ctrl+
Enter always sends; while answering, the send button becomes Stop.

**Chats** (drawer / column): header "Chats" + `square-pen` "New chat". A
`SidebarSection` per bot Instance: dot + Computer name, path
`ada-macbook/bot/default` (`· starting` / `· offline, seen 3 h ago` when
not Ready); its chats on the rail with relative time; the current marked by
the bar. An Instance not Ready: "Its chats show once it’s ready." Offline:
its chats from the last copy, read-only. Footer: "‹ Connect" back link and
the avatar.

**New chat** (Drawer): "Run Claude Code on" RadioGroup of bot Instances
(not Ready ones disabled with their status), then the same groups as
Tools for this chat (Web, then each Plugin's MCPs) as peers of it, with no
heading over them, `primary` "Start chat". **Tools for this chat** (Drawer): a **Web** group
first, "Search the web" and "Read web pages" checkboxes, both on by
default, with "Claude asks you before an MCP changes anything once it has
read the web."; then the MCPs grouped by Plugin (legend +
about), a row per Instance with an MCP ("Ada-MacBook / work"); unavailable
ones disabled with why ("Failed: Docker is not available", "old-thinkpad is
offline, seen 3 h ago"). `primary` "Save tools".

### Video `/plugins/video`

A stack of its own inside the App's: the list, then a video.

**List.** Large title "Videos". A section per Computer with Video: the
Computer's name as the section header; an idle ring and "offline · seen 3
h ago" only when it isn't online (an online one says nothing). The
Instance path (`ada-macbook/video/default`) shows only when the
Computer runs more than one Video Instance. **Setup** while it runs is one
row, not a card: busy dot, "Setting up · Downloading the speech model",
the overall % right in a 4ch slot, a 2px bar under it, and a "Details"
disclosure for the four stages. Setup that needs you stays a Failed card
(what is wrong, the command to copy, "Check again"), its stages behind
"Details". Browser sign-in not set up is one `stale-foreground` caption
with a "Set up" link. **Rows**: 96px thumb (`aspect-video`, `rounded-md`),
title `ListTitle` on one line, one status line:

| State   | Line                          | Mark                                           |
| ------- | ----------------------------- | ---------------------------------------------- |
| Done    | `0:31 · 22% shorter`          | none                                           |
| Working | `Rendering · 62%` (overall %) | busy dot; a 2px bar on the thumb's bottom edge |
| Waiting | `Waiting for another video`   | idle ring                                      |
| Stopped | `Stopped at 40%`              | idle ring                                      |
| Failed  | `Failed while downloading`    | failed dot, line in `failed-foreground`        |

Dock: `primary` "New video" (shortcut N).

**A video, working.** The large title is the video's title, clamped to 2
lines (1 from a 40rem-wide screen) in a box of exactly that height, with
two skeleton lines until the title is known: nothing under it moves when
it arrives. Under it one progress block: the current step's plain label
("Rendering"), the overall percent right-aligned in a fixed `w-[4ch]`
`tabular-nums` slot, one 4px bar weighted across the 8 steps, and the
step's latest line in caption, one line, its height kept when empty. No
"step 6 of 8", no second bar, no dot: the bar is the state. The steps and
the log sit behind one "Details" disclosure, closed by default, the log
under the steps. Dock: `secondary` "Stop".

**Stopped** is the same block, frozen: "Stopped while rendering", the bar
in `muted-foreground`, "Finished steps are kept." Dock: `primary`
"Resume". **Failed**: the Failed card (`rounded-3xl`, failed tokens),
"Failed while downloading" in `failed-foreground`, the message in
`text-body`, "Resume starts again from downloading." in
caption; then "Details". Dock: `primary` "Try again".

**Done.** The video edge to edge (phone) or `rounded-lg` in the gutter
(on a wide Page); under it the title (`text-bar`, 2 lines) and one caption,
`0:22 · 45% shorter · 9 cuts`; then tabs Summary, Transcript, Cuts. The
Summary tab has no "Summary" heading (the tab says it); Chapters and Key
points share one row grid, a 3rem time column then the text, each row one
button that plays from there. The bar holds only `⋯`.

**A cut** (Drawer): title "Cut 2 · Ad", description the reason and
`0:07–0:11 · 4.3 s`; the stage is always an `aspect-video rounded-lg`
box, whatever it holds (player, "Preparing clip…", a problem and "Try
again"), so the sheet never changes height; Previous and Next under it,
and ← → with a keyboard.

### Settings `/settings`

Large title "Settings". **Account**: name and email. Switching, adding and
signing out are the Account menu at the rail's foot (§4.1). **Appearance**: Tabs pill
System / Light / Dark, "Set for this phone only." **Saved on this phone**:
size and freshness, `ghost` "Clear saved data" → Dialog, hint "Your
Computers keep their own data. This only clears the copy this phone shows
when it’s offline." Version at the foot.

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

## 10. From 768px

The same routes, Actors and Pages; only the frame changes (§4.2): the
rail, the Nested Panel and the Page stand side by side, with no swipe and
no drawer.

### 10.1 Actions where the pointer is

- The Dock stays at the Page's foot, its action stretched to the content's
  width, its reason under it.
- Drawers are centered dialogs (they are from 640px on anything but a
  touch screen).
- Swipe actions become hover: a row's own buttons show on hover and focus.

### 10.2 Keyboard

| Key                | Does                                                                                                                    |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| Tab                | Rail → Nested Panel → Page, in that order                                                                               |
| ↑ / ↓, Home / End  | Move through the Nested Panel's rows (focus only; it opens nothing)                                                     |
| Enter              | Open the focused row                                                                                                    |
| Esc                | Close the dialog or menu                                                                                                |
| N                  | The screen's "New …": New video, New chat, Add instance, focus "Add a to-do". Not ⌘N: browsers keep it for a new window |
| Delete / Backspace | On a focused to-do: remove it, with Undo                                                                                |
| ← / →              | In a cut: previous, next                                                                                                |
| k, Space, j, l, t  | On a video: play/pause, back 10 s, forward 10 s, theater                                                                |

Every key is shown where its action is: in the button's `title` and
`aria-keyshortcuts`. Focus rings are always visible
(`focus-visible:outline-2 outline-ring`).

### 10.3 Content follows its Page

Page content sizes from its container (`@container/page`), not the
viewport: prose stops at 65ch, lists and media take the Page. A video's
split layout (video + summary | transcript and cuts) starts when its Page
is wide enough, never at a viewport breakpoint.
