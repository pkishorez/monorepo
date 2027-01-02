A component's page says what one piece is; this says how pieces make a
whole, so a screen built from them looks designed even when nobody
designed it. It is `src/ui/composition.md` in web-platform, and the docs
site shows it as the Composition page.

Add a principle when a screen settles one; change one only by writing
down what replaced it, and why.

## Building a screen

Work in this order, whatever the screen is: a to-do list, a settings
page, a chat.

1. **Start from the job.** Write down what a person comes to the screen
   to do, and the one action that does it. That action is the screen's
   primary button.
2. **Split it into regions.** Each region does one thing: a list, a form,
   a toolbar, a header. A region that does two things is two regions.
3. **Fill each region with components.** Pick the component for each
   need. If none fits, the UI is missing one: add it, don't draw around
   it.
4. **Space by how things belong.** Parts of one thing sit close, things
   in a row further apart, regions furthest.
5. **Check it under a thumb, then under a mouse.** At phone width with
   touch, then at desktop width with a mouse.

## App shapes

Four shapes cover most apps. Each is an example in `examples/shells`.

- **Header only:** a small app, a settings screen, a sign-up, one task. A
  header with a back button, the title and a menu, then the content, which
  alone scrolls, in a column no wider than reads well. The page's one
  action is a `Dock`: at the foot under the thumb on a phone, in the header
  from `md`, where a mouse looks for it.
- **Sidebar and header:** docs, dashboards and most tools. On a desktop a
  sidebar column on the left and the page on the right. On a phone the
  page fills the screen; the header's button opens the sidebar as a
  drawer, a swipe right pulls it out, and a swipe left, a tap on the page
  or following a link shuts it. `effect` picks how it opens.
- **Sidebar and tabs:** a to-do or mail app, where the sidebar picks what
  to look at and the tabs how to look at it. On a phone the tab bar sits
  at the foot, and the page shrinks back into a card as the sidebar opens
  (`effect="stage"`). On a desktop the tab bar stays at the foot of the
  page beside the sidebar.
- **Tabs and rail:** a few equal places, with Settings apart. On a phone a
  tab bar at the foot; on a desktop the same places as a rail down the
  left, Settings at its foot. They are two pieces, not one that changes
  shape: the tab bar is hidden from `md`, the rail below it. Every place
  stays drawn while another is current, only hidden, so what it holds,
  such as a frame, keeps its place.

## Principles

- **Build from components.** A button is `Button`, never a styled
  `<button>`. Plain elements and classes are for layout only: rows,
  stacks, grids and the gaps between.
- **Compose, never restyle.** An app passes a component no class that
  changes how it looks. See [Compose, don't restyle](#compose-dont-restyle).
- **The parent places, the component draws.** A component never sets its
  own margin, width or position. Whatever holds it does, through
  `className`, so a component fits anywhere.
- **One primary action on a screen.** It is the only thing in color, so it
  is what the eye finds first. A dialog over the screen counts as its own.
  A screen with no single main action has none, and its buttons are
  `secondary`. Weight comes from variants, never from a color or a size
  picked for one screen.
- **Space by relationship.** About 8px (`gap-2`) between parts of one
  thing, such as a label and its field; 16px (`gap-4`) between items;
  24 to 32px (`gap-6`, `gap-8`) between regions. One gap for everything
  melts a screen into a block.
- **Density follows the pointer; layout follows the width.** Components
  grow for a thumb and tighten for a mouse on their own; see
  [Density follows the pointer](#density-follows-the-pointer). Whether
  things sit in a row or a stack depends on the room there is, with a
  width breakpoint such as `sm:`.
- **Disabled says why nearby.** A disabled control shakes when pressed,
  but a shake doesn't explain. Say what's missing beside it, such as
  "Fill in your email to continue", or leave the control enabled and
  explain after the press.
- **Touch first.** Every screen works by thumb before it gets denser for
  a mouse: targets at least 44px, nothing reachable only by hover, and
  the main action within reach of a thumb.
- **Name a role, not a style.** Text is `text-body`, a color is a token, a
  button is a variant, a height is `h-control`. A one-off value means the
  UI is missing something.
- **Monospace is for code.** A command to copy, a log, code in Markdown.
  Names, paths, hashes, versions and tool calls are set in the sans, and
  told apart by weight, color and `tabular-nums`, never by `font-mono`.
- **A wash, not a fill.** A row, a nav link or a menu item under the
  pointer takes a faint wash, 5% of the text color, and the current one
  8%. Its text keeps its color, and nothing moves.
- **One frame, every width.** An app composes its frame from blocks: a
  `Sidebar` beside its `SidebarContent` from a breakpoint and a drawer
  below it, a `Page` with its `Header`, and on a phone a `TabBar` at the
  foot. `examples/shells` shows the usual ones. A page never says where
  it is drawn, and changes its own layout with `@…/page:` container
  queries, never `md:` or `lg:`.
- **Opening one thing is a `Stack`.** The list is its `StackScreen`, and the
  thing its `StackNext`: a `Page` with a `StackBack` first in its header. The
  list stays drawn, and keeps its place, under it. With `open`, a closed
  screen is kept too, its edge rests at the right of a phone, and a swipe left brings it back. From `md` it is a whole page, or with
  `wide="panel"` a column beside the first. One more level is a Stack in
  the opened screen. Around a `StackOver`, on a phone it covers more than its
  Stack, such as the `TabBar` too: the bar never moves, so nothing has to
  come back as the screen closes.
- **Going deeper, level after level, is a `Trail`.** It is a Stack on a
  phone, with the same parts, `TrailScreen` and `TrailNext`; from `md` the newest is the largest, the earlier ones lie smaller
  behind it, and the cursor on one slides the later ones aside. Lay each
  screen out for 360px, and mark the open row `aria-current="page"`.
- **A message makes its own room.** What is said above a page's content goes in
  `Page`'s `notices`: it fades in and the content glides down. How a place is
  doing goes in the line under its title, which has its room already.
- **A pull refreshes the page, not its header.** Give `Page` a `refresh`,
  with what it says while it asks and how it ended. Only the content moves
  under the finger. A mouse can't pull: a button that starts the
  same refresh says how it went in its own place, and the page stays still.
- **Edges meet the gutter.** The bar's end icons, the
  dock's button and every row's text start and stop on the content's
  16px (or 32px) gutter, because the bar, the dock and a `List` share
  the content's frame. Things that line up read as one surface; 8px off
  reads as a mistake.
- **A conversation never scrolls by itself.** What someone reads stays
  where it is as a reply streams or older messages arrive; only the
  end is followed, until the reader scrolls. Sending brings the sent message
  to the middle with room for the reply under it, and a button goes back to
  the end. The Chat
  block's `Transcript` does this; never a list of messages of a screen's
  own.
- **A dot centers on the first line beside it.** Put it in a box as tall
  as that line (`ListDot`), and the row `items-start`, so a second line
  under it never drags the dot down between the two.

## Density follows the pointer

Every component is sized for a thumb first, and takes shadcn's sizes
under a mouse or a trackpad. The pointer decides, never the width: an
iPad is wide and still touch, a narrow desktop window still has a
mouse, and a device whose pointer is unknown gets the touch size.

| Size           | Under a thumb | Under a mouse | Utility                                 |
| -------------- | ------------- | ------------- | --------------------------------------- |
| Control        | 44px          | 36px          | `h-control`, `size-control` for an icon |
| Small control  | 40px          | 32px          | `h-control-sm`, `size-control-sm`       |
| Extra small    | 28px          | 28px          | `h-control-xs`                          |
| Item           | 44px          | 32px          | `min-h-item`, in a popup or a nav       |
| Row, one line  | 44px          | 36px          | `min-h-row`                             |
| Row, two lines | 56px          | 48px          | `min-h-row-2`                           |

- **Text in a control is 16px on touch and 14px under a mouse:**
  `text-control`. Fields, menu items, select options, row titles and nav
  links use it. 16px keeps iOS from zooming into a field. Text people
  read (body, a description, an answer in Markdown) stays `text-body`,
  16px, at every pointer.
- **One class, never a pair.** `h-control` is 44px on touch and 36px
  under a mouse by itself; never write `h-11 pointer-fine:h-9`. Padding
  and gaps tighten with `pointer-fine:` inside a component: shadcn's
  `px-2.5` and `gap-1.5` on a button and a field.
- **Small things still reach 44px on touch.** A small or extra small
  button, a checkbox, a radio, a switch and a pill tab draw a band around
  themselves that makes the target 44px, which a mouse drops. A target is
  never under 24px.
- **A mouse keeps its hover and focus.** Hover shows only where something
  can hover, and every focus shows a ring.

## Compose, don't restyle

Apps compose web-platform's components; they never restyle them.

- **No `className` that changes how it looks.** Not its size, padding,
  type, color or radius: no `h-11`, `px-2`, `text-[17px]`, `font-normal`,
  `text-muted-foreground`, `rounded-full` or `active:scale-100` on a
  component.
- **Round by role, not by size.** An app's own surface takes
  `rounded-card` on the page, `rounded-surface` when it holds rows a few
  pixels in, `rounded-control` for what is pressed and `rounded-inset`
  for what sits inside that: never `rounded-lg` or a pixel value. See
  Corners in the foundations.
- **Use what it offers:** a variant, a size, a prop such as `flush`, a
  part such as `ListTitle`, a text role, a density utility.
- **If something is missing, add it here.** A look an app needs is a new
  variant, size, prop or part in web-platform, with its docs, so every
  app gets it and the next one doesn't draw it again.
- **`className` is for placing:** margin, flex or grid placement
  (`flex-1`, `self-end`, `col-span-2`), and a width in a layout
  (`w-full` in a row of fields, `max-w-sm`). The parent places, the
  component draws.
- **An app's own markup follows the same roles.** Its text is a text
  role, its heights the density utilities, its colors tokens.

## Button

- **The primary button comes last.** In a row, people read toward it, so
  it sits at the end. On a narrow screen the same buttons stack full
  width, and the primary one lands at the bottom, nearest the thumb:

  ```tsx
  <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
    <Button variant="secondary">Cancel</Button>
    <Button onClick={save}>Save changes</Button>
  </div>
  ```

- **A label is a verb and its object:** "Save changes", "Delete project".
  Never "OK", "Yes" or "Submit": the label alone should say what
  happens.
- **Return the Promise.** An async `onClick` returns its Promise, and the
  button shows it is pending and ignores presses until it settles. Never
  keep a loading flag of your own for it.
- **A label that changes rolls, and moves nothing.** Change the words and
  the button rolls the old ones out. Give `labels` every label it can
  show, and it keeps room for the widest. For an icon, or a button that is
  not a `Button`, use `Roll`.
- **Destructive actions ask first.** A `destructive` button opens a
  confirmation, and the button that confirms repeats the verb: "Delete
  project", not "Confirm".
- **An icon alone needs a name.** A `size="icon"` button takes an
  `aria-label`, and is usually `ghost` where several sit together, as in
  a toolbar.
- **Pick a size by how close buttons sit.** `default` for a form, a
  dialog or a page; `sm` and `icon-sm` where several sit in a row, as in a
  toolbar or a card; `xs` and `icon-xs` inline beside text, or in a
  dense desktop tool such as DevTools. A dock's button fills the
  dock by itself: never `w-full` on it.
- **Actions under content are `quiet`.** Copy, Retry, Like under a
  message: `variant="quiet" size="icon-sm"`, muted until the pointer is on
  them.
- **What no Button fits is a `Pressable`,** such as a tile: a button with no
  look of its own that still sinks, and is felt. Never a bare `button`.
- **On a muted surface, `surface` replaces `secondary`,** whose fill
  vanishes on grey.
- **A text button in the flow sits on the content's edge** with
  `flush="start"` (or `end`): "Details", "Previous" and "Next" line up
  with the text around them. Never a negative margin of the app's own.
- **A picker in a bar is a title.** `size="title"` holding a
  `ButtonTitle`, its name over a subtitle, set as the bar sets its own:
  `<Button variant="ghost" size="title"><ButtonTitle subtitle="Ada-MacBook" icon={<ChevronDownIcon />}>Home server</ButtonTitle></Button>`.
- **Going somewhere is a link.** A button that opens another page renders
  an `<a>` through `render`, so it can open in a new tab:
  `<Button render={<a href="/settings" />}>Settings</Button>`.

## List

- **A row says what it holds with parts:** a lead (`ListDot`,
  `ListCheck`), then `ListText` with a `ListTitle` and a `ListCaption`,
  then its end. Never a class for the title's size or color.
- **`rowClass({ lines })` sizes the row.** One line is `min-h-row`, two
  `min-h-row-2`, and a row of a title over a caption fills them exactly.
  A row with a thumbnail is a two-line row.
- **A checkbox leads in a `ListCheck`,** 24px wide at every pointer, so
  the text after it starts 36px past the gutter, whether the checkbox is
  drawn at 24px or 16px. Its `ListItem` takes `divider="check"`.
- **A dot centers on the first line.** In a one-line row it centers on
  the row, whatever the text is set in.
- **The keys run through a page.** Every `navigable` list in one
  page, or one nested panel, is one run: ↑/↓ carry on across its sections.
- **On a phone a row's wash runs edge to edge; from 1024px it is inset**
  8px from the sides, rounded, with the text still on the gutter.

- **One of a few choices is a `ListOption`,** in a drawer that closes as it is
  picked. No radio, and no "Done".
- **A page of settings groups its rows with `List card`,** one surface for each
  `ListSection`.

## Menu

- **A menu runs an action; a select picks a value.** A menu keeps no
  value once it closes. If what was picked should stay on screen, it is
  a Select.
- **Its trigger is a Button:** `secondary` with a label, or `ghost`
  `size="icon"` with an `aria-label` for a row's actions:
  `<MenuTrigger render={<Button variant="secondary" />}>Options</MenuTrigger>`.
- **Items are verbs:** "Rename", "Move to". A destructive item comes last,
  after a separator, and asks first, like a destructive button.
- **A thing with actions takes a `ContextMenu`.** A row, a card, a message:
  holding it, or right-clicking it, opens the same menu its "⋯" opens. The
  "⋯" stays in sight, on the thing or at the top of its own page, because
  nobody finds a long press on their own.

## Command

- **A command menu is for many actions, or places, found by typing.** A
  few actions behind a button are a Menu; a value to keep is a Select.
- **A palette opens from anywhere.** Put it in a `CommandDialog`, open it
  with `mod+k`, and show the key on its trigger with a `Kbd`.
- **A command beside its control sits in a Popover,** as its whole
  content: the popover drops its padding and the command its own border,
  so there is one edge, as a `CommandDialog` has.
- **Running a command closes the palette.** Close it from `onAction`;
  the action runs as it closes.
- **Commands are named like menu items:** verbs, "New file", or the
  title of the page they go to. A group label names the kind, "Files",
  never "Results".

## Tabs

- **Tabs are sections of one place, not places.** Each tab's content
  belongs to the same thing, such as a project's overview, activity and
  members. Going somewhere else is a link, and steps in order are a
  page each.
- **Two to five tabs, labeled in a word or two:** nouns, "Activity",
  never verbs. More than fit the row scroll, but if you need many, a
  Select picks them better.
- **Three or four short labels fit a phone, and then the row can be
  scrubbed** as well as the panels swiped: pressed anywhere, the mark
  comes to the finger and follows it, the content slides to the tab it
  is nearest, and the tab is selected where it is let go. More than fit
  scroll instead.
- **The tabs stay at the top.** A `TabsList` right inside its `Tabs` is
  held there while the content goes under it, on a page and in a drawer
  alike, and each tab opens at its own place. One in a row of its own is
  not held, so wrap it only with `fill`. A surface of its own color or
  padding says so with `--surface`, `--surface-gutter`, `--surface-top`
  and `--surface-pad`; `Page`, `Dialog`, `Drawer` and `Popover` do.
- **Tabs that are a whole page or drawer take `fill`,** and each panel
  scrolls on its own.
- **On a phone, panels swipe.** Put them in `TabsPanels`, edge to edge
  with the screen, with no border or background of their own, so the
  content moves rather than a box. A tap there slides to its panel.
  Under a mouse (`pointer: fine`) a click or a key switches at once, with
  no slide, as under reduced motion. For the one row of tabs a Stack or
  Trail screen is about, `anywhere` lets the swipe start on its header or
  dock too. While that screen keeps one just closed, a swipe left brings
  that back first.
- **An empty tab stays.** Leave its panel empty and it says so; don't
  hide the tab, or the others shift.
- **Nothing in a panel swipes sideways.** A carousel or a row that
  scrolls sideways inside a panel fights the swipe between tabs.
- **Panels of a similar height.** The panels sit side by side, so the
  window is as tall as the tallest, and a short one leaves space below.

## Fields

- **Every text control sits in a `Field` with a `FieldLabel`.** A bare
  `aria-label` is only for a control its context names, like a search
  box in a toolbar.
- **A field's parts sit 8px apart, fields 16px, and the buttons 24px
  below the last field.** `FieldGroup` spaces fields for you.
- **An error says what's wrong and how to fix it:** "Enter an email like
  ada@example.com", never "Invalid". It shows after a submit, not while
  someone is still typing.
- **Anything beside an input goes in an `InputGroup`:** an icon, fixed
  text such as `https://`, or a clear button. Never place it by hand.
- **Related fields share a `FieldSet` and a `FieldLegend`,** so they can
  be named and disabled together.
- **A Select in a sticky bar can't lift above its dim.** The bar is a
  stacking context of its own, so the box is dimmed with the page while
  only the list stays bright. Pass `modal={false}` to a Select in a
  toolbar or header.
- **Select options are nouns,** and a Select gets its options in `items`
  too, so it shows the chosen label before the list first opens.

## Choices

- **Pick by when it takes effect.** A switch applies at once. A checkbox
  is saved with the form. A radio group picks one of a few options, all
  in view; for many options, use a Select.
- **The control and its text share one `Label`,** so a press on the text
  reaches it. The text comes after a checkbox or a radio and before a
  switch.
- **A switch's label names the setting** and stays the same, on or off.
  A setting in a list is a `SwitchRow`, a checkbox a `CheckboxRow` and a radio
  a `RadioRow`: the whole row is its label, and sinks as one.
- **A radio group is named,** by a `FieldLabel`, `aria-label` or
  `aria-labelledby`.
- **"Select all" is a `CheckboxGroup` with a `parent` checkbox;** never
  work out the mixed state yourself.
- **A segmented control is a radio group drawn as a row,** for two to
  five short options that apply at once: a view, a level. Name it like
  a radio group. More options, or longer words, are a Select. Under a
  larger control, as in a popover, it takes `size="sm"`.

## Over the page

- **Pick the lightest that works.** First on the page itself. Then a
  Popover, for something small about one control. Then a Dialog, for a
  side task that needs room. If it needs its own link, or several steps,
  it is a page.
- **A popover loses nothing when left.** A field or two, or a few words
  more, beside the control they are about. A list of actions is a Menu,
  and a value to pick is a Select.
- **A dialog is a task to finish or to leave.** Its title says the task,
  "Edit profile", and its buttons end it, in `DialogActions`, in Button's
  order: primary last.
- **Every dialog and drawer has the same frame:** its title at the top left,
  its × at the top right, drawn by the component. Never draw another, and
  never leave one out: `dismissible={false}` is for work that would be lost.
  The one exception is a tall drawer of choices that apply as they are
  tapped: `hasClose={false}`, with a **Done** at its foot, where the thumb is.
- **On a phone, typing decides its shape.** Nothing to type in, a drawer:
  `phone="drawer"`, within thumb reach, closed by a swipe, a question of
  one line included. A field anywhere in it, the top of the screen:
  `phone="top"`, clear of the keyboard, with a `DialogBar` for its title and
  main button. A field never goes in a drawer.
- **A drawer is a phone's shape, never a desktop's.** A Drawer is a
  Dialog that is always a drawer on a phone, for a task made for a
  thumb: filters, a picker, a question. The actions on one thing are a
  Menu. On anything larger
  it is a dialog.
- **Every one has a title,** even a small popover: it is what a screen
  reader calls it.
- **Dim the page only when it must wait.** A popover dims the page and
  holds it still by default. One that only informs, beside work going
  on, takes `modal={false}`.
- **A Launcher is a companion, not a task.** Opened by one button in the
  page's header, never a button floating over the page: a sheet half the
  page high on a phone, pulled up to fill it, and a panel that stays
  beside the page on a desktop. A chat with an agent about the page. One
  per page, and never a "+" for adding: that is a Dialog.
- **A toast tells; these ask.** Nothing that needs an answer goes in a
  toast, and nothing that only reports goes in a dialog.
- **A tooltip is a few words, never the only way.** It names an icon
  button for a mouse, or adds a hint. A finger never sees it, so the
  button keeps its `aria-label`, and nothing to read or press goes in a
  tooltip: that is a Popover.

## Display

- **A badge is a word or two, read, never pressed.** Something that
  does a thing is a Button. How a thing is goes in a `secondary` badge with a
  `StatusDot` before the word; `destructive` is for something wrong or ended.
- **Write a shortcut once, as `keys`:** `<Kbd keys="mod+k" />` shows ⌘K
  on a Mac and Ctrl+K elsewhere. Children are for single keys, "Esc".
- **A key hint is never the only way.** Whatever a Kbd names can be done
  without the key. A hint beside a control is for a keyboard: hide it on
  touch with `hidden pointer-fine:inline-flex`.
- **Scroll the page, not a box, where you can.** A ScrollArea is for a
  region that scrolls inside a page, such as a list in a panel. The page
  itself keeps the browser's scrollbar.
- **The scrollbar floats over the edge.** Leave about 12px clear at the
  edge it sits on (`pb-3` for a row that scrolls sideways), and name a
  region worth finding with `role="region"` and an `aria-label`.

- **Fold what is long and seldom read.** A tool's output, the steps
  behind an answer: a Collapsible whose trigger says what is folded in a
  few words, "Ran 3 commands". What most people read stays open.
- **Copy is a CopyButton,** never a Button of an app's own: it shows
  whether the copy worked. Its `label` says what it copies, "Copy the
  command". Under content it is an icon alone; in a section's header,
  give it words.

## Reading

- **Markdown is for words a person or a model wrote;** an app's own
  words are its own markup, in the text roles. Pass `streaming` while
  more is arriving, so the code in its last block is highlighted once.
- **Code is Code, never a `pre` of an app's own.** Give it a
  `language`, a name or the file's name, and it highlights itself once
  it is on screen. A change to a file is a Diff, from the text before
  and after, or a patch.
- **Code sits flush with the text around it,** on the content's edge,
  as Markdown places it.

## Feedback

- **Skeleton when the shape is known, Spinner when it isn't,** or when
  an action is running. A pending Button already shows its own spinner.
- **Loader for a whole screen,** or an app within one, that would arrive in
  pieces. It covers the screen until all of it is ready. An app has one
  `isWholePage` at its root, never one inside another at the same time.
- **Loading shows late.** A Skeleton fades in only after half a second,
  so what is quick to load is simply there, and a Loader waits as long. Give anything else that says
  something is loading `animate-shown-late`, which does the same.
- **Progress when how much work is known,** such as a count of files,
  with the count in words beside it. It keeps its room before and after
  the work, so nothing moves when it starts.
- **A Spinner beside words that say what's happening is `aria-hidden`.**
  The words carry `role="status"`.
- **Whatever holds Skeletons has `aria-busy`.** The Skeletons are hidden
  from screen readers.
- **An Empty title says what's missing** ("No messages yet"), and its
  description says what to do next. Its buttons follow Button's order,
  primary last.
- **One `Toaster` per app,** near the root. A toast reports something
  that just happened. Its action is a shortcut, like Undo, never the only
  way to do something.
- **What the state says is a `ToastNotice`,** drawn beside the screen it is
  about: it shows once, leaves after a few seconds or as soon as the state
  goes, and `onGone` clears the state. `toast()` is for a moment that no state
  keeps.

## Opening something full screen

Keep the collection mounted while its viewer is open. A person who closes
the viewer should find the same tab, scroll position and focused row.
Use the item they pressed as the origin of the transition. Give an item
opened without a visible source a simple fade. Under reduced motion,
skip the travel in both directions.

| Surface  | Where a gesture starts             | Result                                |
| -------- | ---------------------------------- | ------------------------------------- |
| Video    | Picture                            | Drag down to close, reverse to cancel |
| Timeline | Seek control                       | Scrub without moving the viewer       |
| Notes    | Text below the video               | Scroll independently                  |
| Tabs     | Panel with no competing row action | Move between peers                    |
| Website  | Inside the frame                   | Leave the interaction to the site     |

Keep a visible Close control outside the frame. Let Escape return to the
originating item when the viewer owns keyboard focus. Keep the title
beside the content if a separate title bar would repeat it.

## Review a journey

Start with one action and its return path. Use the real controls with
sample data. Try an empty list, a slow response, a lost connection and a
retry before wiring up live services. Test with a thumb, then repeat with
a pointer and keyboard. Check what stays put when a gesture is cancelled.

Try the [full-screen examples](/web-platform/examples) in order, finishing
with the library. Switch tabs, scroll several rows, open a lesson and
return to the same spot.
