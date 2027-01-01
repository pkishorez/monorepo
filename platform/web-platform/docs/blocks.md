# Blocks

How the smaller blocks behave, and why. The larger ones have pages of their
own: [chat.md](./chat.md), [code.md](./code.md),
[markdown.md](./markdown.md), [sidebar.md](./sidebar.md),
[swipe-row.md](./swipe-row.md), [trail.md](./trail.md) and
[watch.md](./watch.md).

## Page and Header

- A `Page` is one screen: its `Header`, the one element that scrolls, and an
  optional dock at its foot. It fills the box it is in, so it sits beside a
  sidebar, above a tab bar or alone the same way.
- Its content sizes from the page, not the viewport: it is the `page`
  container. Write `@md/page:`, never `md:`, to change its layout.
- A `Header` is one row, at least 52px at every pointer, holding what the app puts in
  it, in order: a `SidebarTrigger` or a back button, a `HeaderTitle` (`large` on the
  page an app opens on), then
  `HeaderActions`. It is a plain element in the flow, above what scrolls.
- The room above that row is the `Header`'s: 8px, 16px from
  `md`, or the notch where that is taller, so no button touches the top of the window. `SidebarHeader` keeps
  the same room. A page never adds its own.
- The header's hairline shows once anything has scrolled under it.
- The page's scroller never hands a scroll on to what is around it.
- A dock's key presses its button, but not while focus is in a field, and
  not while a dialog, an alert dialog or a menu is open: a key pressed under
  one is its own.

## Tab Bar

- A bar of tabs for a phone's thumb: capsules of tabs with a pill under the
  current one, and tabs on their own as circles, such as Settings at the end.
- It is a row in the flow, not fixed. The app puts it last in a column that
  fills the screen, and it sits at the foot.
- It holds no state. The app marks the tab it is on `current`, and each tab
  is a button, or a router's link through `render`.
- A finger that moves 6px along a capsule drags its pill. Letting go presses
  the tab under it, so a link is followed as a tap would.
- A tab never flashes blue under a thumb.
- The pill is drawn before the tabs, so they paint over it, and it follows a
  drag without lag.
- A badge on a tab's icon is ringed in the bar's color, so it reads over the
  icon.

## Settle

- `Settle` holds things in a column that come, go and change places while someone
  looks: a new one fades into its place, one taken out goes at once, and the others
  slide to where they now belong. Give every child a `key`. `List` does the same for
  its rows with `settles`, and its card grows and shrinks with them.
- Every change moves the same way, whether someone pressed or it came from outside.
  Only what it is first drawn with is simply there. A whole `Settle` that only stood in
  while a page loaded gets another `key` once it has, so the page is simply there too. A
  `List` inside another `Settle` keeps its `key`, so it grows with what lies under it.
- What stands in while rows load, such as a `Skeleton`, is as tall and as many as what
  most often comes, so that little moves as it lands.
- A row whose words change, such as Stop that becomes Start, keeps its `key`, so it
  stays where it is.
- A screen of a `Trail` that lies behind another is held still.
- Under reduced motion it only fades. That is the device's setting, until the app calls
  `setReduceMotion('on' | 'off')`; `useReduceMotion()` reads which it is.

## Title Drawer

- The large title of a place, with a chevron, over one line on how it is: a
  few words, with a `StatusDot` before them only when all is not well. It goes first in a `Header`, in place of a
  `HeaderTitle`, on the page an app opens on.
- The whole of it is one target. Only the title is the button's name, and the
  line is a status, so a screen reader says when it changes.
- Its drawer has a tab for each section, and opens on the first. It keeps one
  height, 26rem or 65% of a low screen, so a short list never makes a small
  sheet and changing tabs never moves its edge; a long list scrolls inside.
- It opens and closes as told. The app closes it once something is picked.
- `TitleDrawerUpdate` stays quiet: two short lines and one small button. An
  update that waits adds an amber dot, and nothing else gets louder.

## Build Report

- For something its reader builds and uses at once. It answers in this order:
  what happened, what to do, why, then the numbers.
- What worked is said to be still in use after a build that failed, so nobody
  wonders.
- The error is the build tool's own words, never put another way, with **Copy
  error** for whoever mends it.
- Its button is quiet: nothing waits for it. While it builds, the same button
  stops it, and what is said comes in below.
- The bars of the last builds share one scale, so a slower one shows.
- It holds nothing. Give it the builds, newest first, and what to do.

## Folder Picker

- The way to the open folder is on one line: the first, "…", and the last two.
  Each goes back to it.
- A folder that can't be picked yet is shown with why, not hidden.
- It holds nothing but the search: the app reads the folders and says what each is.

## Theme Picker

- A button that opens the themes, each a row with a small window of the app
  in that theme, its name, and whether it is light or dark. So what a theme
  looks like is plain before it is picked.
- A pick shows at once and shuts the panel. It holds no theme itself: give it
  the one shown and what to do with a pick, such as an app's
  `useTheme().setTheme`.
- Each small window's edge is a hairline inside it, black on a light theme
  and white on a dark one, so it shows on any panel.

## Freshness

- How long ago something was, said the way a phone says it: `just now` under
  a minute, then `4 min ago`, `3 h ago`, `yesterday`, the weekday within a
  week, then the day and month.
- A no-break space joins each number to its unit, so the two never wrap
  apart.
- On screen it is said again every 30 seconds, in tabular figures so it never
  jumps as it counts. It is a `<time>`, so the moment itself is there for
  whatever reads the page.

## Page Message

- What a whole page says when it has nothing to show: what is happening, what
  to do, and at most one thing to press. `Empty` is for a place in a page;
  this is the page.
- Its parts sit at fixed places under its top edge whatever it says: the
  icon, the headline, room for two lines of sentence, then room for one
  action. A page that goes from connecting to away to not working only
  changes its words.
- The words cross-fade in 150ms, and nothing fades the first time.
- It is a status region, so a screen reader says each new message, and it
  never takes the keyboard.

## Stale Banner

- One sentence over a screen that shows a last copy: offline, or a refresh
  that failed. A failed one may carry one action, such as Retry.
- It is a status region, so a screen reader says it when it appears, and it
  never takes the keyboard.
- Its colors are the app's: a stale banner reads `--stale-surface` and
  `--stale-foreground`, a failed one `--failed-surface`,
  `--failed-foreground` and `--failed-border`, each falling back to a
  neutral.
- The sentence is set in the label role at its regular weight, the icon a
  16px glyph on its first line, so a sentence that wraps keeps the icon by
  its start.
- A failed banner keeps its words in full ink and puts the color on the icon
  and the ring alone: a paragraph of red reads as alarm, not as one refresh
  that failed.
- Its action is a small pill raised off the banner by a ring, its touch
  target 44px reaching over the banner's padding.

## Status Dot

- A live state as a dot: green when it is ready, muted while it is busy, amber
  when it waits for a person, red when it failed, and a hollow ring when it
  is stopped or unknown.
- A busy dot breathes, the only loop it has, and holds still under reduced
  motion or when stale.
- It is hidden from screen readers: the words beside it carry the meaning,
  never the color alone.
- It is 6px, 8px in a status card. A list of things that are all well needs no
  dots: show one where it tells two apart.
- Each tone is a token of the theme. An app may set its own with
  `--status-ready`, `--status-busy`, `--status-waiting`, `--status-failed` and
  `--status-idle`.

## Voice Field

- Dots that follow a voice while the app listens, and lie still when it does
  not.
- It is given how loud the last two seconds were about twelve times a second,
  and draws the frames in between, 180ms behind, so that the next update is
  there before it is needed.
- The loudest moment it was given fills it, so a quiet voice moves it as much
  as a loud one.
- It draws only while something moves, in the color of the text around it, and
  is hidden from screen readers.
- Under reduced motion it follows the voice and no longer turns by itself.

## List

- A list runs out past the content's gutter to the screen's edges, so a
  row's press fills the width; `--gutter` brings its text back to the
  content's edge.
- A row is the app's own `button` or link, drawn with `rowClass` and marked
  with `ROW_DATA`, so a navigable list can move between rows.
- On touch, a row's press shows 50ms late, so a scroll doesn't light every
  row it crosses, and fades slowly, so a tap is seen.
- From `lg` a row's wash is inset: the row stands 8px in from each side with
  rounded corners, and its padding gives the 8px back, so its text stays on
  the gutter and nothing moves when a row becomes current. The hairline above
  it stops 8px short of the right edge to match.
- A row's padding is what its text leaves of its height. One line of 16px
  text on a 24px line plus 2 × 10px is 44px under a thumb; 14px on 20px plus
  2 × 8px is 36px under a mouse. Two lines: 24 + 18 + 2 × 7 = 56px, and
  20 + 18 + 2 × 5 = 48px.
