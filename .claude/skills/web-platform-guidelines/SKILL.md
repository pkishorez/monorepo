---
name: web-platform-guidelines
description: The shared words for UI in this monorepo (Tabs, Stack, Drawer, Dialog, Context menu and the rest), when each one is right, and how every screen must feel under a thumb and under a mouse. Use before designing, building, restructuring or reviewing any screen on web-platform, when the user names a piece of UI ("put a drawer there", "make it a stack"), and when something "feels off".
---

# Web platform guidelines

Every app here is used on a phone and on a desktop. Both must feel made for
it. This file says which piece to reach for and how it must feel. It is
enough on its own; three files hold the detail, read when you need it:

- [composition.md](../../../platform/web-platform/src/ui/composition.md):
  how each component is used, spaced and named.
- [touch.md](../../../platform/web-platform/docs/touch.md): focus, the
  keyboard and gestures on a touch screen.
- [foundations/decisions.md](../../../platform/web-platform/src/ui/foundations/decisions.md):
  color, type, density and motion, and why.

## The words

The user says these words and means exactly these things. Use them back.

| Word             | What it is for                                                   | On a phone                                                        | On a desktop                                                                                 |
| ---------------- | ---------------------------------------------------------------- | ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| **Page**         | One place, with its title and its one main action                | Full screen                                                       | The middle column, or beside a Sidebar                                                       |
| **Tabs**         | 2 to 5 views of one place                                        | Swipe between them, or tap                                        | Click                                                                                        |
| **Stack**        | Opening one thing from a list, and going back                    | A whole page slides in; swipe right is back                       | A large page over the list; Back, or Esc, leaves                                             |
| **Trail**        | Going deeper, level after level, and moving between the levels   | A Stack: swipe right is back                                      | The newest largest, earlier ones smaller behind it; the cursor on one slides the later aside |
| **Sidebar**      | Going between many places                                        | A drawer from the left                                            | Always beside the page                                                                       |
| **Drawer**       | A question, or a few choices, answered by tapping                | A sheet from the bottom; swipe down closes                        | A small dialog in the middle                                                                 |
| **Dialog**       | Anything with a field to type in                                 | At the top, clear of the keyboard                                 | In the middle                                                                                |
| **Menu**         | A few actions behind a "⋯" button                                | Beside its button                                                 | Beside its button                                                                            |
| **Context menu** | The same actions, from the thing itself                          | Long press                                                        | Right-click                                                                                  |
| **Popover**      | A little more about one control                                  | Beside it                                                         | Beside it                                                                                    |
| **Watch**        | A video, with more about it, that keeps playing while you browse | Pinned at the top, details under it; swipe down for a mini player | A large page; minimized, a card at the bottom right                                          |
| **Toast**        | Something happened; perhaps Undo, or one next step               | Above the bottom edge                                             | Bottom right                                                                                 |
| **Dock**         | The main action of a page, held in sight                         | At the thumb                                                      | At the foot of the page                                                                      |
| **Launcher**     | A companion to the whole page, such as a chat with its agent     | The whole screen, in from the right; swipe right closes           | A panel on the right, from the same header button                                            |

In code: `Tabs`, `Drawer`, `Dialog`, `Menu`, `ContextMenu`, `Popover`,
`Launcher` and `Toaster` are `@kestack/web-platform/ui/components/*`; `Page`, `Sidebar`,
`List`, `Stack`, `Trail` and `Watch` are `ui/blocks/*`.

## Which one

Ask in this order and stop at the first yes.

1. Can it happen at once and be undone? **Do it, and say so in a Toast** with
   Undo. Never ask first.
2. Is it a video to watch, with more about it? **Watch.**
3. Is it opening one thing to look at? **Stack.** Is it one of several levels
   people move between, such as project, worktree, app? **Trail.**
4. Is it another view of the same place? **Tabs.**
5. Is there anything to type, even after a tap? **Dialog**, `phone="top"`.
6. Is it one question, or a choice made by tapping? **Drawer.**
7. Is it a list of actions on one thing? **Context menu**, with its "⋯".
8. Can it not be undone? **Drawer** that asks, its button repeating the verb:
   "Delete", never "OK".

A **Launcher** is not on this list: it is not a step in a task but one
companion for the whole page, a chat with the page's agent. A page has at
most one, opened by a button in its header, never one floating over the
page; a Connect App gets both from the kit, never draws its own.

**One frame for all of them.** Every Dialog and Drawer has its title at the top
left and an × at the top right, drawn by the component and always in the same
place; with a `DialogBar`, the main button sits beside the ×. Never draw another
×, and never ship one with no way out. The one exception is a tall Drawer of
choices that apply as they are tapped: `hasClose={false}`, with a **Done** at
its foot, where the thumb is.

Never: a field in a Drawer. A Dialog that opens because something finished.
A Drawer over a Drawer. A Dialog where a Toast would do.

## Screens we build

Reach for one of these before drawing a new one. Sketch it in these words
first, and agree on the sketch before any code.

**A list.** Rows open a Stack. The most common action on a row is a button in
sight and a swipe to the right; the rest are its Context menu. In a Connect
App, adding happens through the Launcher's chat: the chat button in the
header opens the agent, which proposes the new thing as a Card the User
approves, so the header and the Dock hold no "+" of their own. Elsewhere,
adding is a "+" in the header or the Dock, never a round button at the
bottom right.

```
Library   tabs: Up next | Vault
  row     tap → stack Item · Done button, swipe right = Done · hold = actions
  chat    → Launcher chat "Save this link" → Card · Approve
  Delete  → drawer "Delete this for good?"
  Done    → toast "Done, in the Vault" · Move to folder · Undo
```

**A thing.** A page in the Stack: the thing itself first and largest, then
Tabs for what is known about it, its "⋯" at the top right, its one main
action in the Dock. Anything seldom used goes behind the "⋯", never in a row
of buttons under the thing.

**Settings.** A page of sections of rows. Each section is
one `List card`. A switch applies at once. A choice of a few opens a Drawer of
`ListOption`s, which closes as one is picked; a field opens a Dialog.

**Many places.** A Sidebar and its page. On a phone the Sidebar is the first
page, or a drawer from the left.

## Under a thumb

- **44px, always.** Every target is at least 44px tall. The one action a row
  or page exists for is a filled button with a word on it, never a bare icon
  or a thin circle.
- **Swipes are the fast way, never the only way.** Each has a button, or a
  place in the menu, that does the same.
- **One system for every swipe: `@kestack/use-gesture`.** A swipe, a drag,
  a sheet pulled down, panels paged: each is a `useSwipe` or one of its
  patterns in a `GestureZone`. Never a library's own drag code, and never
  touch or pointer listeners of a component's own: two systems fight over
  one finger, and one that misses a lift is stuck until the screen closes.
  The one exception is Kabuki DevTools' floating button, which
  `@kestack/use-gesture` cannot drive; why is in
  [its ADR 0013](../../../devtools/kabuki/docs/adr/0013-a-button-and-a-card-that-asks-one-question.md).
- **Whatever stacks goes back with a swipe right,** a page, a whole-screen
  view, or a screen inside a drawer, from anywhere on it. A `GestureZone`
  inside a Dialog or Drawer sets `data-zone-gesture="auto"`, since the
  Dialog turns gestures off for its content.
- **One meaning each way.** Swipe right is back, or Done on a row. Swipe left
  is the next tab, puts a finished row back, or brings back the screen just
  closed. Swipe down closes a Drawer.
  With a Sidebar, right opens it and left closes it.
- **One point where letting go acts, for every swipe:** 40% of the way with its
  momentum, or on a 500px/s flick. Turning back cancels. use-gesture's `travel`
  does it; never a number of your own.
- **That point is felt, once, as a light tap,** and again if the finger comes
  back over it. Swiping between tabs, scrolling and paging photos are silent.
- **A row wins on itself, going back wins everywhere else,** the left edge
  included, 24px of it, even over a row that swipes right.
- **A Drawer has one height, its content's.** Never half open, never a Drawer
  from a Drawer. What needs more is a page in the Stack.
- **A Sidebar is light:** one light tap as it opens or shuts, and one for the
  entry pressed, which shuts it without another.
- **Tabs swipe on a phone, and always stay at the top.** Every `Tabs` has
  its panels in `TabsPanels`, and its `TabsList` right inside it, where it
  is held at the top while the content scrolls. A tap on a phone slides
  to the panel; a click or a key under a mouse switches at once, with no
  slide. Tabs that are a whole page or a
  whole Drawer take `fill`, and each panel scrolls on its own.
- **The next swipe never waits for the last.** A page let go of is on its
  way out, and the one under it can be swiped at once.
- **A gesture follows the finger.** It moves from the first pixel past its
  start, gives with tension past its end, and settles with a spring from the
  speed it was let go at. A quick flick counts as much as a long drag. The
  whole of what moves moves: never a page without its title.
- **A long press answers while it is held.** Use `ContextMenu`: the thing
  sinks for a third of a second, then its menu opens. Never a hold with
  nothing to see.
- **The keyboard rises only when a field is tapped.** Nothing it can cover
  matters while it is up. Fields are 16px or larger.
- **Nothing depends on hover.**

## Under a mouse

- Every row has a right-click, every page in a Stack closes with Esc, and
  everything is reached with Tab.
- Hover is a faint wash. Nothing grows or moves. The one exception is a
  Trail, which slides the later screens off the one under the cursor; its rules are
  in [trail.md](../../../platform/web-platform/docs/trail.md).
- **Going back costs a move, never a hunt.** Nobody should aim for a Back
  button at the top left to pick the next row of a list.
- What a phone shows as a full page, a desktop shows large, near full height,
  centred over what it came from. Use the room: a phone's column stretched
  across a wide window is not a desktop screen.

## How it moves

Motion answers a touch or shows where something came from. If it does
neither, leave it out.

| What                                              | How                                                                                             |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| A hover                                           | 150ms, `ease-out`                                                                               |
| A press                                           | Down in 70ms, back on `ease-land`: the `press` class. A third as far under a mouse              |
| A menu, a toast, a tooltip                        | 200ms, `ease-out`, from what opened it, `scale-96` to full and never from nothing               |
| A dialog, a drawer                                | 250ms on the sheet curve `cubic-bezier(0.32, 0.72, 0, 1)`, leaving in 200ms                     |
| A page or a whole screen coming in from a tap     | a spring, `visualDuration` 0.2 to 0.3, no bounce                                                |
| A finger moving something                         | 1:1 with the finger: no easing, no duration, tension past its ends                              |
| Let go: leaving, springing back, settling         | `SPRING` from the foundations, `visualDuration` 0.2, no bounce, seeded with the finger's speed  |
| Paging a whole screen after a flick               | a spring, `visualDuration` 0.25, no bounce, seeded with the finger's speed                      |
| Something already on screen that moves            | `ease-in-out`                                                                                   |
| Things in a column that come, go or change places | `Settle`, or `List settles`, whatever changed them. What it is first drawn with is simply there |
| Leaving                                           | One step quicker and quieter than it came: 200ms, or `SPRING`                                   |
| Anything from the keyboard, or done all day long  | Not at all                                                                                      |

- Only position, scale and opacity move, and colors fade. Never a height, a
  width or a margin, and never `transition-all`.
- What can be reversed midway is a transition or a spring, never a keyframe.
- **Never type a spring of your own.** Use `SPRING` from
  `@kestack/web-platform/ui/foundations`, or a number from this table.
- **Act when it looks done, not when the spring stops.** A spring with no
  bounce spends as long again creeping the last pixel: Motion's
  `onComplete` comes about twice its `visualDuration` late. Close, pop or
  report a screen once it is about 98% of the way.
- **What belongs together starts together.** Once a close is decided, the
  screen leaves and everything it changed comes back at the same moment,
  such as Connect's tab bar giving back a whole screen, never one after the
  other.
- **Nothing jumps in size while it moves.** A bar that slides away or back
  floats over the page while it moves, and only then takes its room.
- Under reduced motion nothing travels or scales; colors and opacity still
  fade. Ask `useReduceMotion()`, or `isMotionReduced()` outside React, never the
  media query: an app may let a person choose, with `setReduceMotion`.
- A toast waits while it is read: held, hovered, or in a hidden window.

## How it feels

A press on glass has to be seen, felt and, a few times a day, heard. Each
moment has one name, from `feedback` in `@kestack/web-platform/ui/foundations`,
and that name decides all three. `Haptics.layer` of `@kestack/plugin-haptics`,
in the app's root Layer, plays what is felt; no screen wires it.

| Moment   | When                                                      | Seen                       | Felt    | Heard             |
| -------- | --------------------------------------------------------- | -------------------------- | ------- | ----------------- |
| `press`  | A button was tapped                                       | It sinks, and springs back | Firm    |                   |
| `change` | A new value: a switch, a checkbox, a tab, a picked option | The mark moves into place  | Light   |                   |
| `open`   | A dialog, a drawer, a menu, a select or a popover came up | The page dims behind it    | Firm    |                   |
| `pass`   | A swipe or a hold reaches the point where it acts         | What is behind pops        | Light   |                   |
| `sent`   | What they wrote is on its way                             | It moves into the chat     | Firm    | A light pop       |
| `notice` | A message showed up that asks for nothing                 | A toast                    | Light   |                   |
| `done`   | Work they waited for went well                            | A toast                    | Success | Two notes, up     |
| `ask`    | The app needs them                                        | A dialog, a warning toast  | Warning | A low, soft knock |
| `fail`   | It went wrong                                             | A toast that says why      | Error   | A quick double    |

- **What the state says is a `ToastNotice`,** such as "Removed" with Undo:
  `onGone` clears the state. What no `Button` fits is a `Pressable`, never a bare
  `button`.
- **The components say all of these but `sent` and `ask`,** which an app says.
- **Under a finger everything sinks, and nothing takes a wash:** a button, a row,
  a tab, an option. The smaller it is, the more it moves. A wash is for a mouse.
- **Even the quickest tap shows.** A press is held for a moment after the
  finger is gone, and dropped at once when it turns into a scroll.
- **Everything that opens dims the page and holds it still,** all but what it
  opened from, and is felt as it does. No screen
  does either itself.
- **A swipe shows one color behind the row.** Its words grow with the finger, and
  pop where letting go will act.
- **Light is secondary, firm is primary.** Light dismisses a toast, opens a
  sidebar, picks an option, or marks a step in a drag. Firm is a button, also
  one that opens a menu or a drawer. `<Button haptic="light">` makes one
  button secondary; `"none"` is for one that plays its own.
- **How it went is told by the taps:** `success` two rising, `warning` two even,
  `error` three. A plain notification is only light.
- **One touch, one haptic.** A press that also picks and opens is felt once, as
  the finger lets go, and one that turns into a scroll is not felt.
- **In a drag, play when something changes,** such as the square under the
  finger, with `haptics.play('light')`, never on every movement.
- **A haptic of your own is a list of taps,** each with its time, strength and
  crispness, for what no name fits. Never weaker than 0.25.
- **Haptics and sounds each have one switch, for the whole app.** For haptics it
  is `Haptics.layerWith({ isOn })`; a component never asks. Keep it on the device.
- **Sound is off until the person turns it on.**
- **Nothing is only felt or only heard.** Many devices can do neither.

## How it looks

- **One main action in a region.** Everything else is quieter than it.
- **Less at once.** Show what most people need now and fold the rest. If a
  page needs explaining, it holds too much.
- **Say what is happening in one line,** in one place, such as "Trimming
  40%". Never a row of states.
- **An empty screen says what goes there** and how to add the first one.
- **Nothing jumps.** Pictures and lists keep their place while they load;
  numbers that change are `tabular-nums`; weight never changes on press.
- **Plain words.** A button is a verb. A problem says what happened and what
  to do, with a button that does it.
- **Built from components, in tokens.** Something missing is added to
  web-platform, with its docs page, and never drawn in an app.

## What good UI is here

Most of what makes a screen feel right is small and invisible. These are
the calls to make every time, with Connect's Settings as the example.

**Spacing comes from one scale.** 4, 8, 12, 16, 24, 32px (`1` `2` `3` `4`
`6` `8`), and `gap` on the parent, never a margin on each child.

- A page's column is `max-w-3xl`, 16px from the edge on a phone (with the
  safe areas), 32px on a wide page. Its title and its content start on
  the same line: Settings' `COLUMN_CLASS` is shared by `PlaceHeader` and
  every place under it.
- Nothing touches the top of the window. `Header` and `SidebarHeader` keep
  8px above their row, 16px from `md`, or the notch where it is taller: put a screen's
  buttons in one of them, and never add top padding of your own.
- A page title has room above it: 24px under the notch, or a 44px Back
  row then the title. Title to first section: about 20px. Section to
  section: 28px (`ListSection`). Inside a card: 12px top and bottom,
  16px at the sides.
- Gaps follow how close things belong: a caption sits under its title
  with no gap, a card's parts 12px apart, cards 16px apart.

**Fill a wide window by its kind.** Width first, then height.

- One list or form alone is a column of about 55% of the room, up to 760px;
  text to read, up to 65 characters a line; a table or an output, all of it.
  Never a phone's 360px alone in a wide window.
- **Every page an app opens on is a `Trail align="center"`** with one
  `TrailScreen` in it, even when nothing opens from it yet. It gives the
  column, and keeps the title, its button and the rows on the same two
  edges. Never a `Page` alone, which spreads its header across the window,
  and never a `max-w-*` of your own. Connect, Todos and Library all do this.
- One thing alone lies in the centre. Two or more stay around the
  centre as one group. Never leave the left empty while the right is full.
- Room above is one number, the `Header`'s, on every page and in every layout,
  so titles side by side, the sidebar's included, lie on one line. It never
  grows with the window or changes with a mode.
- Lines between columns run from the top of the window to the bottom.
- **Never centre a list from top to bottom.** It would jump with every row
  that comes or goes. Only what has one fixed size is centred that way, such
  as a sign-in or an empty state, and a little above the middle.
- Empty room under a short list is fine: it is where the list grows. Don't
  fill it. If a page always looks empty, show the next level beside it.

**Hierarchy by subtraction.** Make the one thing that matters plain and
let the rest recede, never everything louder.

- One title per column, in `text-screen`. A sidebar's own title is
  smaller (`text-lede`, semibold) so the page beside it leads.
- A section title is `text-caption` muted; a row title `text-control`;
  what belongs under a row is quieter still: `text-label` at normal
  weight, muted when off.
- Color, not weight, shows a state. Nothing bolds on hover or press.

**One thing on a screen stands out.** A screen is paper and ink, with one
color on it, `primary`, on the one thing that needs attention. When several
things ask to be looked at, none is. Color is always a token, never a value
of your own.

- `primary` is only for the Button of the one main action, once on a screen.
  A dialog or drawer over the screen counts as its own. A `Button` is
  `primary` by default, so give every other one a variant. In a list, the
  button on each row is `secondary` or `quiet`. A screen with no single main
  action has no color at all.
- What is on, checked, selected, current or under way is ink,
  `foreground`: Switch, Checkbox, Radio, Tabs, Progress, a count.
- `success` is green: it runs, or it worked. `warning` is amber: it waits
  for a person, such as an update or a sign-in. Both color a `StatusDot` or
  an icon, and the words beside it stay ink. As a pill, they are a
  `secondary` Badge with a `StatusDot` in it.
- `destructive` is red: it failed, or can't be undone. It alone may color
  words, or tint a button or a badge (`/10`). On its way, stopped and
  unknown are neutral.
- Surfaces have no hue: the page and its sidebar are `background`, a group
  on the page is `card`, what floats is `popover` with `shadow-popup`, a
  field is see-through with `border-input`. A pressed or hovered row is
  `foreground/5`, the current one `foreground/8`.
- Never a filled card, a border or a line of words in a status color, and
  one mark for each thing.
- What is well needs no words: "Online" beside a name is a green dot alone,
  with the word for a screen reader. A title's line has no dot when all is
  well. Everything else says its word beside the dot.
- An update is one amber dot on its tab, two short lines and one small
  `secondary` button. It never outranks "Open", the thing a person came for.

**Group and nest so ownership reads at a glance.** What belongs to a thing
sits inside its surface and starts under its name.

- Apps: each App is one `rounded-card` with a hairline ring; its glyph,
  name and "⋯" on top; what it may use as one muted line under the name;
  its Computers as rows indented to the name (`ml-16`), split by
  hairlines, each with its switch at the card's right edge. A Computer
  never floats as a peer of the App.
- A hairline starts where the text starts, never under an icon.
- Radius by role: `rounded-card`, `rounded-surface`, `rounded-control`,
  `rounded-inset`; never `rounded-lg` or a pixel value.

**Few buttons lead.** Section actions ("Add", "Check again")
are `quiet` and small; a filled button only for the one next step, such
as a banner's "Turn on".

**Loading: shown once, then never again.** (Kabuki rule 7.)

- Reads are cached: a Replica for table rows, a Kabuki `Query` with
  `staleTime`, `tags` and `persist` for a plain request. A revisit draws
  what it knew at once and asks again behind it.
- Only `Pending`, the first load ever, draws a `Skeleton`, shaped like the
  rows it stands for: same row height, lead, two lines, its switch or
  "⋯". Section titles are real text even while their rows load, so
  nothing jumps when the rows land.
- A refresh behind what is shown is at most a quiet word in place: the
  Computer page's "Check again" reads "Checking…". Never a spinner over
  content, never content swapped back to a skeleton.
- A failure with something known keeps it and says so in one line:
  "Couldn't reach Ada-MacBook. This is what it said last." with Check
  again. Only with nothing known does the page become the error.
- Slow parts load apart: each section of the Computer page has its own
  Query, so Keys show while agents are still being checked.
- Low-stakes writes are optimistic: a switch, a reorder, a model's effort
  change at once (a Mutation's `optimistic` patch) and roll back with why
  if refused. A key, a removal or anything that can't be undone waits for
  the answer and says so on its row ("Saving…").
- A change that can wait offline shows on its own row, with the `saving`
  block: dimmed on its way, "In queue" while it waits, a check once saved,
  and an ⓘ that opens why it was refused. Never a banner or a second list.

**Motion** follows How it moves: 150ms `ease-out` for presses and hovers,
200ms for menus, the sheet curve for drawers, a spring of
`visualDuration` 0.2 for a Stack page. Content that arrives from a read
is simply there: no fade or slide on load.

**Touch targets.** 44px tall for every row, switch row and button under a
thumb; a whole row is the label of its switch, so tapping the name works.

**Empty and failed states** say what goes there and how to get it, in one
sentence and one button: "No keys on Ada-MacBook. An app that needs one
asks for it by name." A failure names what failed and offers Retry or
Check again, never "Something went wrong".

## Before it is done

Look at it at phone size with touch, then at desktop size with a mouse, in a
light and a dark theme, and answer each:

1. Could someone do the main job with one thumb, without reading anything?
2. Does every swipe and long press have a button that does the same?
3. Is every target 44px, and the main action the clearest thing there?
4. Does anything to type sit at the top, and nothing to type in a Drawer?
5. Does what can be undone happen at once, with Undo?
6. Right-click, Esc, Tab: do all three work on a desktop?
7. Slow it down: does everything come from where it was touched, and leave
   quicker than it came?
8. With a very long title, with nothing in it, with a Computer away: does it
   still hold?
9. How a gesture feels is judged on a real phone. Say so when you have not.
