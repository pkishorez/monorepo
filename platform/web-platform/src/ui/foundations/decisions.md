# Foundations: decisions

Every decision about the new UI's foundations, and why it was made. Add a
decision here when it is made; change one only by writing down what
replaced it and why.

## How the foundations grow

- **Lift, don't predict.** A value joins the foundations when two
  components need the same one, not before. Guessing a scale in advance
  leaves values nothing uses, and values that fit nothing.
- **Some things are decided by principle, not by use.** Color, type and
  motion are set up front, because each component would otherwise pick
  its own and there would be nothing common to lift. They hold only what
  principle decides; recipes, such as how a button looks pressed, live in
  components until a second component needs the same one.
- **Type and motion follow the Emil skills** (`emil-typography`,
  `emil-animations`). Where a value here differs from them, the reason is
  written beside it.
- **TypeScript is the source; CSS is generated.** Each foundation is a
  list in TypeScript, with what each value is and where it is used.
  `pnpm generate` writes its CSS, `pnpm build` runs it first, and a test
  fails while the CSS on disk differs. The docs pages read the same
  lists, so they can't drift from the code.
- **Generated CSS is written the way the formatter writes it,** so
  formatting it on commit changes nothing.
- **Nothing leaks.** Everything that could clash with another stylesheet
  applies only to an element marked `data-ui-theme` and what is inside it,
  as it had to while the deprecated UI shared pages with this one. New
  names, such as `text-body`, are global, because nothing else uses them.

## Colors

- **shadcn's names, our values.** Every token is named as shadcn names
  it, so anything written for shadcn reads it.
- **Every surface has its text color**, paired in the token list:
  `card` with `card-foreground`, `primary` with `primary-foreground`.
- **One thing on a screen stands out.** `primary` is the only hue a screen
  has, blue in light and dark and a deep ink blue in paper, and only the
  Button of the one main action wears it. When several things ask to be
  looked at, none is. It was neutral until every screen read as grey.
- **What is on is ink.** A checked Switch, Checkbox or Radio, a selected tab
  and a Progress bar are `foreground`, where shadcn uses `primary`: three
  switches in color would outrank the button.
- **Color says how something is, and only when it matters.** `success` is
  green: it runs, or it worked. `warning` is amber: it waits for a person.
  `destructive` is red: it failed, or can't be undone. Each is drawn in a
  dot or an icon, and the words beside it stay ink. Only red may color words,
  or tint a button or a badge. Never a dot and a colored line for the same
  thing. What is only on its way, stopped or unknown stays neutral. What is
  well and expected says nothing.
- **Status colors can be read as text.** Each has 4.5:1 or more on
  `background` and on `muted` in every theme, red on its own tint too, and
  stays inside sRGB. The focus ring has 3:1. Green and amber keep one hue
  family across the themes; only lightness and chroma are picked for each.
- **No sidebar or chart colors.** shadcn has thirteen; nothing here used
  them. A sidebar is the page with a line beside it.
- **Card and popover are separate tokens** even where their values
  match: a card sits in the page, a popover floats above it, and the dark
  theme makes it lighter.
- **Three themes:** `light`, `dark` and `paper`. Midnight and forest were
  dropped: neither looked good enough to keep. Whoever had picked one gets
  the app's default.
  A theme is only values, for colors and the corner radius; it does not
  compile until it gives every token one. Each is a file under
  `tokens/themes/`, listed in `themes.ts` in the order a switcher shows
  them, so adding one is a file there and a line in the list.
- **Themes apply through `data-ui-theme`,** not `.dark` or `data-theme`,
  which the deprecated UI set on `<html>` while both lived on one page.
- **No `dark:` in a component.** The theme decides colors through the
  tokens, so a component draws the same classes in every theme.
- **`dark:` follows the scheme, for an app's own drawing.** Inside any
  theme whose scheme is dark, generated from the theme list, so a new
  dark theme needs nothing more. An illustration or a canvas may need it;
  a component never does.
- **One corner radius per theme, five roles drawn from it.** A component
  never picks a size such as `rounded-lg`; it names what it is:
  `rounded-control` for what is pressed or typed in, `rounded-surface` for
  what holds controls (a menu, a popover, a toast), `rounded-inset` for
  what sits inside a control or a row, `rounded-card` for content on the
  page, `rounded-sheet` for a dialog. A theme still rounds everything at
  once, and every pair keeps its proportion.
- **Nested corners share a centre.** A surface's corner is a control's
  plus the 4px around it, and an inset's is a control's less the 8px
  around it, so the gap between two curves stays even all the way round.
  Copying the outer corner onto the inner one pinches it; it made
  the theme previews of a round theme look like blobs in their rows.
- **Small things stay small.** Anything under about 40px takes the inset
  corner, which never goes under 3px and never grows with a round theme
  the way a multiplier does: a 32px tile with a 13px corner is a blob.
- **A pill only inside a pill.** `rounded-full` is for what is a capsule
  everywhere (a pill tab, a badge, a switch, a button under a thumb); a
  rounded rectangle never holds one flush to its edge.
- **Light and dark take paper's corners, 6px,** not shadcn's 10px: crisper,
  so controls read as tools rather than soft cards.
- **What is held in the hand is round, whatever the theme.** Under a
  thumb a button is a pill and a sheet's top corners are 32px, the same
  curve as the tab bar's capsule, so the pieces a thumb reaches read as
  one family. Under a mouse a button keeps the theme's corner, as a
  tool should.
- **Most values are still shadcn's.** They get tuned once real
  components show where they look wrong.

## The theme an app shows

- **One theme per page, on `<html>`.** `createTheme` makes it; a part of
  the page may still show another by marking itself.
- **Kept in a cookie, read in the browser.** A static page is cached for
  everyone, so the server never draws a theme; the script in the head
  reads the cookie and marks `<html>` before the first paint. A cookie,
  not local storage, so every app on one domain can share the pick.
- **A page that is no website keeps the pick in local storage.** iOS
  keeps cookies only for `http` and `https` pages, so a phone app's page,
  served from `capacitor://localhost`, would lose a cookie at once and
  show the default the next time it was focused or shown. Such a page
  keeps the pick in local storage under the same name, and never reads a
  cookie; a website never reads local storage. One store per page, so
  there is only ever one answer.
- **The page's color before any stylesheet.** The script sets the
  theme's background on `<html>` and in the `theme-color` meta, and its
  color scheme, so nothing flashes white while CSS loads.
- **Each app picks its own default and cookie.** Without a pick, the
  default it names; `light` when it names none.
- **A switch reaches every tab.** At once in the same page, and in other
  tabs when they are next focused or shown, or at once where the browser
  reports cookie changes. Only themes kept in the same cookie follow one
  another.
- **No transitions fire while the theme changes.** Every transition is
  off until the next frame has painted, so all colors swap together
  rather than each fading at its own pace.
- **A switch fades the whole page once.** Where the browser has View
  Transitions, the old page fades into the new one as one picture, in the
  browser's own quarter of a second. Under reduced motion, in a frame, and
  where the browser has none, it swaps at once.
- **On iOS Safari, a switch fades the new theme in.** iOS 26 Safari
  ignores `theme-color` and reads its status bar's color from the page
  once, again only when a large opaque fixed layer appears: a new
  background on `<html>` left the bar the old theme's color until a
  drawer opened. So there a switch covers the page in the new background,
  in the browser's top layer, and fades it out over 200ms on the Out
  curve; Safari reads the cover, and the reader sees the new theme fade
  in. A phone app has no such bar, so it fades as above. It is an opacity
  fade alone, so it stays under reduced motion. Not in a frame, which owns
  no status bar.
- **A page that draws a switch itself turns both fades off,** with
  `fades: false`, as the docs' sunset does. On iOS Safari it then has to
  draw new opaque fixed strips at the top and bottom edges, 6px tall and in
  front of everything, or the bars keep the old color.
- **The cookie sits on the widest domain the browser accepts,** so every
  app on the site shares one pick. Browsers refuse a public suffix such as
  `app`, so on `docs.example.app` it lands on `example.app`; on
  `localhost` it stays the host's own.
- **Frames follow their parent.** A page passes every change on to its own
  frames, whatever their origin, and a page in a frame shows the theme its
  parent shows.
- **An icon can follow the theme.** A `<link>` that names one file per
  theme, such as a favicon drawn in each theme's colors, is pointed at the
  theme's own on every paint.
- **In a phone app the clock and battery follow the theme.** They sit over
  the page, so each paint tells Capacitor's `SystemBars` whether they go on
  dark or light. Left alone they follow the phone's theme, and can vanish
  into the page.
- **One runtime, shipped as its source text.** The code that keeps the
  theme is one function that uses nothing outside itself, so a page with
  no bundle and no React, such as one a Worker writes, runs it as it is.
  React's side, `createTheme`, only puts it in the head and reads what it
  put on `<html>`; neither touches a cookie or a listener. React is told
  to expect the attributes through `suppressHydrationWarning`.

## Type

- **Roles, not sizes.** Text is named for where it sits: `text-caption`,
  `text-label`, `text-body`, `text-lede`, `text-title`,
  `text-display`. A role says where it belongs; `text-sm` does not.
- **A role fixes size, line height, weight and letter spacing
  together,** so text in one role looks the same everywhere.

  | Role    | Size | Line | Weight | Spacing |
  | ------- | ---- | ---- | ------ | ------- |
  | caption | 13px | 18px | 400    | none    |
  | label   | 14px | 20px | 500    | none    |
  | body    | 16px | 24px | 400    | none    |
  | lede    | 20px | 28px | 400    | none    |
  | title   | 36px | 42px | 600    | -0.02em |
  | display | 48px | 52px | 600    | -0.03em |

- **Six roles to start.** More are added when a component needs one, by
  the same lifting rule. A section heading between lede and title is the
  likely first.
- **Line height tightens as text grows,** from 1.5 for body to about 1.08
  for display. Caption and label are denser than body on purpose: they
  sit on controls, not in paragraphs.
- **Title is at least 1.75 times the lede, and heavier,** so the two never
  blur.
- **Nothing below 12px;** caption, at 13px, is the smallest. Body is
  16px, the web's default.
- **Two families: Inter and JetBrains Mono,** the same the deprecated UI used.
  Roles differ by size and weight, never by a second sans.
- **Every theme uses the same families.** A theme is colors and corners;
  a font per theme can come later if one needs it.
- **Inter loads with a fallback sized to match it,** the local Arial with
  Inter's metrics, as Next.js's font loader computes them, so a late swap
  changes the letters' shapes but moves nothing. Inter is declared with
  `font-display: swap`, and `FontPreload` asks for its Latin file before
  the stylesheets are read, so on most connections it is there for the
  first paint. The preload names the very file `font-inter.css` uses: the
  app's bundler gives both one URL.
- **Sizes are written in pixels, as a person reads them;** the CSS gives
  the size in rem and the line height without a unit, so both follow the
  reader's own font size.
- **On every marked element:** the families, `font-synthesis: none`, so
  a missing weight shows instead of being faked, and font smoothing.
  These sit in the base layer, so a utility on the same element still
  wins.
- **Fixed-width digits on numbers that change,** with `tabular-nums`.
- **Fields are 16px on touch screens,** so iOS does not zoom in, and
  14px under a mouse: `text-control`, on the pointer, never on a width
  breakpoint.
- **Monospace is for code alone:** a command to copy, a log, code in
  Markdown. A name, a path, a hash or a version is set in the sans,
  told apart by weight, color and `tabular-nums`. A test fails if a
  component or a block sets `font-mono`.
- **Reading columns stop near 65 characters,** with `max-w-prose`.

## Motion

- **Motion is feedback, not decoration.** It answers a question: did the
  click land, where did this come from, where did it go. If it answers
  none, it is cut.
- **How often decides whether it moves.** Seen many times a day, like a
  command menu or tab switching: no animation. From the keyboard: never.
  Now and then, like a menu or a dialog: short. Rarely, like a welcome:
  it may take longer.
- **Tailwind's names, our curves,** as with shadcn's names for colors:

  | Class         | Curve                                    | For                           |
  | ------------- | ---------------------------------------- | ----------------------------- |
  | `ease-out`    | `cubic-bezier(0.32, 0.72, 0, 1)`         | Anything appearing or leaving |
  | `ease-in-out` | `cubic-bezier(0.645, 0.045, 0.355, 1)`   | Something on screen moving    |
  | `ease-in`     | `cubic-bezier(0.55, 0.055, 0.675, 0.19)` | A short exit, 150ms at most   |

  `ease-out` is the Emil skill's default for entrances and `ease-in-out`
  its cubic curve. The skill lists no `ease-in`, as it allows one only
  for short exits; ours is the standard cubic one. They apply only inside a marked element,
  so a page's own Tailwind keeps its curves outside it.

- **A pressed tab moves its panels on a spring.** The browser's smooth
  scroll keeps its own slow pace, and `ease-out` and `ease-in-out` were
  tried in its place. The spring starts still, never bounces, and is
  within 5% of the tab in 250ms, the panel duration, rather than
  `SPRING`'s 0.5s, which felt slow for something pressed this often. The
  tab's mark rides on it. A swipe stays the browser's own: taking over
  its release to finish it on the same spring was tried, and swiping felt
  worse for it.
- **A tab's mark moves on `ease-out`, in 150ms,** when it moves on its own
  rather than riding the panels. On `ease-in-out` in 200ms it had barely
  left its tab a third of the way in, and felt slow for a press made this
  often.
- **Hover and color changes use `transition-colors` as it is:** 150ms
  on Tailwind's soft default curve. Constant motion, like a spinner, uses
  `ease-linear`.
- **Four durations, Tailwind's own classes:** `duration-150` for hover
  and press, `duration-200` for tooltips, menus and toasts,
  `duration-250` for dialogs, drawers and sheets, `duration-350` for
  pages. Nothing in a product screen passes 300ms but a page.
- **Durations need no CSS of their own.** Tailwind's `duration-*` classes
  are already the numbers; the decision is only which four are used.
- **An exit takes the step below its entrance:** a 250ms dialog leaves in
  200ms, 20 to 30% quicker, as the skill asks. Press, at 150ms, stays at
  150ms.
- **One spring for anything that follows a finger,** from Motion, used by the Drawer, the back swipe and every whole-screen close:
  `{ type: 'spring', visualDuration: 0.2, bounce: 0 }`. A spring carries
  on from the finger's speed, where a curve starts again from rest. No
  bounce in product screens. It was 0.5s until the Gallery used it: a
  photo flying open over half a second, or even a third of one, felt
  heavy beside iOS Photos, which is done in about 200ms, and nothing else
  used the spring yet.
- **Move only position, scale and opacity.** Never width, height or
  margins.
- **Two things do change size**, as nothing else is laid out again by them:
  a Slider's filled line as it snaps to a step, and Connect's Composer, whose
  box opens from one row to two lines and to four while the User talks.
- **A press on a disabled control shakes it:** 4px side to side, each
  swing smaller, in 250ms, so it says "not now" without a word. It is a
  one-off animation from `shared/`, used by Button, Switch, Checkbox,
  Radio and Select, and it doesn't play under reduced motion. Chrome and
  Safari send `pointerdown` to a disabled button, only not `click`, so the
  press can be heard; a browser that sends nothing just doesn't shake. As a
  one-off animation, each press restarts it cleanly and leaves no class
  behind.
- **Never enter from nothing:** start at 95% scale and transparent, never
  `scale-0`. Scale from where the layer came from, such as its button.
- **Things that move together share duration and curve,** like a dialog
  and its backdrop.
- **Open and close with transitions, not keyframes,** so a reversal
  midway turns smoothly back. Keyframes are for what always runs to the
  end, such as a spinner.
- **Nothing animates on first load.** What is already in place appears.
- **Reduced motion is always honored, from one source.** Movement goes and
  fades stay. `<html>` says what the person chose, set by
  `setReduceMotion('system' | 'on' | 'off')`; without a choice the device
  decides. Classes read it through `motion-safe:` and `motion-reduce:`, a
  component through `useReduceMotion()`, and code that starts an animation
  by hand through `isMotionReduced()`. Never Motion's `useReducedMotion` or
  a media query of your own: they know only the device.
- **Try them in this order, and stop at the first that does it.**
  1. A CSS transition on `ease-out`, 150ms: a press, a hover, a color, a
     switch.
  2. A CSS transition on `ease-out`, 200 to 250ms: a menu, a dialog, a
     drawer.
  3. A CSS transition on `ease-in-out`: one thing on screen that moves by
     itself.
  4. `SPRING`, with no bounce: what a finger moves or lets go of.
  5. `Settle`: things in a list or a page that come, go or change places
     whatever caused it. It is the one place that animates layout, on
     `SPRING`. What it is first drawn with is simply there. It once moved
     only within a second of a press, so that answers landing one by one did
     not slide a page as it opened, but that guessed: a slow answer to a
     press snapped. What stands in while something loads is as tall as what
     comes, so that little moves.

  `ease-in` is only for a quiet exit of 150ms at most.

- **Choosing a radio answers at once.** The fill changes with no fade, and
  the dot is drawn by the radio itself (`before:`), never added and
  removed: a dot that comes and goes waits for its exit before the next
  one shows, and fast taps queue up behind it. The dot grows by a
  transition, so a tap midway turns it around; unchecked, it goes at once.
- **A segmented control's pill is drawn once,** behind every option, and
  slides to the checked one, moving and changing width only. It is placed
  at once the first time, and under reduced motion.
- **A switch's thumb only slides, in 250ms, 150ms under a mouse,** and the track
  changes color on the same time and curve, so they read as one thing. It once
  stretched while held and landed with a spring; that looked loose. Under
  reduced motion the thumb jumps and only the color fades.
- **Under a finger everything sinks, and nothing takes a wash.** A button, a
  row, a tab, an option in a menu, a switch with its row. The wider it is, the
  less: a row goes to 97%. A wash is for a mouse, where it says what the pointer
  is on; a finger is already on it.
- **A checkbox or a radio sinks with its words.** The whole `Label` answers the
  press, wherever it is touched, and the box does not sink again inside it.
- **A checkbox's check draws itself** as the box springs back from the press.
- **A scrollbar shows while the pointer is over its area or it scrolls,**
  fading in 150ms, and lets presses through while hidden. On touch it
  shows only while a finger scrolls, as a phone's own does.
- **A Spinner is two dots that come together and part, every 640ms;** alone on
  a screen, in a Loader, every 990ms, as what is large moves more slowly. Under
  reduced motion they stay where they are and pulse, so it still shows work
  under way. They move as a ball on a rubber band does: gathering speed,
  fastest past the middle, slowing into rest. CSS has no such curve, so
  `motion.css` draws it in small steps.
- **A Loader comes in, and is seen before it goes.** Its dots fade in over
  200ms and stay for 600ms in all, so a wait that ends just then never flickers.
- **A Loader lets go in about 300ms, once it was seen and its content is ready.**
  It never waits for the end of a beat. The dots come together, grow and fade over
  content that already lies in its place.
- **A toast enters in 200ms on `ease-out` and leaves in 150ms on
  `ease-in`,** carrying on the way it was swiped. Under reduced motion only
  opacity changes.
- **A tooltip grows a little out of its trigger and fades in 200ms,** and
  leaves quicker. One that opens right after another, along a toolbar,
  doesn't move at all.
- **A press is a foundation: the `press` class.** At 97% over 150ms a quick
  tap was over before it showed, and a finger covers what little did. It now
  goes down in 70ms, to 95%, or 90% for an icon alone and 85% for a checkbox,
  with a change of shade, and lands with `ease-land`, a spring that goes an
  eighth past its place. `data-pressed` holds it for 120ms even after a
  shorter tap; `:active` could not. `--press-depth` turns it into a rise for a
  whole app.

- **Under a mouse a press goes a third as far,** and lands in 150ms without
  going past. A finger covers what it presses; a pointer doesn't, so the same
  sink looked like a zoom, most of all on wide buttons. A row and a switch keep
  their size, and only change shade.

## Layers

- **Four depths, named, and nothing else.** Page (0, no class), sticky
  bars (`z-sticky`), the overlay that dims the page while a popup is open
  (`z-overlay`), and what must stand above a dim (`z-lifted`), such as a
  dialog's close button. No component or app writes a z-index of its own; a
  test fails if one appears in the new UI.
- **Popups take no layer.** UI SDK opens them in the browser's top layer,
  above every z-index, so they need no number and no layer can cover
  them.
- **What a popup opened from shows through a gap in the dim,** cut to its
  shape, rather than being lifted above it. On iOS everything that scrolls is a
  stacking context, so nothing inside could be lifted, and the button was
  dimmed with the page. The gap is measured as the popup opens, and again when
  the window changes size.
- **While the page is dimmed it doesn't scroll.** A wheel or a finger
  scrolls the popup and nothing else. UI SDK locks the document alone, and an
  app's pages scroll in an area of their own.
- **The layers are utilities, not theme values,** so they exist only where
  a class names them and never reach a page's own z-index
  classes.
- **One order inside a component: a pile.** A component that piles its
  parts, like toasts, isolates itself, and each part gives its place as
  `--stack-index`; `z-stack` puts the front on top.
- **The dim is black at 50% over the page blurred by 6px,** in every
  theme, like a shadow, not a token. Black at 40% alone was too faint to
  set the page aside, above all in the dark themes, where black on
  near-black barely shows; the blur does that in any theme. One dim,
  in `shared/`, behind every popup that holds the page still: a menu, a
  context menu, a popover, a select, a dialog and a sheet.
- **The blur fades in with the dark,** from sharp and clear, on the
  popup's own timing, so the page softens rather than snapping out of
  focus. Behind a sheet it runs on the sheet's own curve, and follows the
  finger as the sheet is pulled down.
- **The blur and what fades it are one element.** A browser can't blur the
  page from inside an element that is itself fading: the blur then snaps
  in once the fade ends.
- **The dim is put at the end of `<body>`,** outside whatever holds the
  control, so `z-overlay` counts across the whole page and covers the
  sticky bars too. It is drawn only in the browser, after hydration.
  Screen readers skip it, and presses pass through it to the popup's own
  handling of a press outside. Outside a marked element it carries the new
  UI's curves itself, so it fades on the same curves as the popup.
- **The dim's black is an image, not a background color,** and so is the
  black behind the Sidebar's drawer. iOS 26 Safari colors its status bar
  and the strip under its toolbar from the background color of a fixed
  element at the screen's edge, painted solid: a dim drawn as a color
  turned both bars black while the page showed through it grey. An image
  gives Safari no color to take, so the bars keep the page's own. They
  are not dimmed with the page; Safari can't show a see-through color
  there.

## Depth

- **A shadow is only for what floats:**
  four elevations, `popup`, `sheet`, `edge` and `drawer`, each a `shadow-*`
  utility over an `--elevation-*` variable. They came with the first
  two users: a sidebar's drawer, and a stacked screen that slides back
  over the one below it.
- **In a dark theme each has an edge of light and a much blacker shadow.**
  They were a ring of light alone, or Tailwind's 10% shadow, and a menu
  read as flat on a card. Its fill, `popover`, is lighter than the card's
  for the same reason.
- **`--hairline` is 1px, or 0.5px on a dense screen,** where a whole CSS
  pixel reads heavy for a divider.

## Touch and mouse

- **Every component works by thumb and by mouse.** It is sized for touch
  by default and tightened with `pointer-fine:`, so a device whose input
  is unknown gets the larger, safer size.
- **Decide by the pointer, never by the width or by script.** An iPad is
  wide and still touch; a narrow desktop window still has a mouse. A media
  query also follows a tablet the moment it gets a trackpad, where a check
  in script guesses once, differs between server and browser, and flashes.
- **Hover needs nothing of its own.** Tailwind's `hover:` already applies
  only where something can hover, so a phone never shows a hover color
  stuck after a tap.
- **Nothing is reachable only by hover,** and every press shows: on touch,
  the press is the only feedback there is.
- **Touch targets are at least 44px.** Under a mouse a control takes
  shadcn's sizes: 36px, 32px for a small one. A smaller control keeps a
  44px target on touch with a band around it that a mouse drops, and no
  target is ever under 24px.
- **Sizes are a foundation: density.** Button, the field box, Tabs, the
  popup's row, List and the nav all needed the same heights, so they were
  lifted into `density/`: each a Tailwind spacing value (`h-control`,
  `size-control-sm`, `min-h-item`, `min-h-row`, `min-h-row-2`) whose
  variable changes under `(pointer: fine)` by itself, so a component
  writes one class, never a `pointer-fine:` pair. The mouse values sit in
  the base layer, which comes after `@theme`'s, so they win; a size the
  same on both is left out.

  | Name         | Touch | Mouse | For                                 |
  | ------------ | ----- | ----- | ----------------------------------- |
  | `control`    | 44px  | 36px  | Buttons, fields, tabs, icon squares |
  | `control-sm` | 40px  | 32px  | Small buttons, pill tabs            |
  | `control-xs` | 28px  | 28px  | Extra small buttons                 |
  | `item`       | 44px  | 32px  | Menu items, options, nav links      |
  | `row`        | 44px  | 36px  | A list row of one line              |
  | `row-2`      | 56px  | 48px  | A list row of two lines             |

- **Control text follows the pointer too:** `text-control` is 16px on
  touch, so iOS never zooms into a field, and 14px under a mouse, as
  shadcn sets controls and rows. Reading text stays `text-body`.
- **shadcn's sizes and spacing under a mouse, never its look.** No
  borders or rings on buttons and no pressed nudge: only its heights,
  `px-2.5` and `gap-1.5`.
- **A row's wash is faint and the same in every theme:** 5% of the text
  color on hover, press and highlight, 8% while current
  (`bg-foreground/5`, `bg-foreground/8`), on every row, nav link and menu
  item. `accent` was 3% in light and 12% in dark, a jump; a mix of the
  text color is as faint in both. Text keeps its color and nothing moves.
- **In a field, typing is not the keys.** `DEVICE_SCRIPT` keeps the input
  last used in `data-input`. An on-screen keyboard types into fields too,
  so there a character, Backspace or Enter, and the keys an on-screen
  keyboard sends while it composes, leave it a touch. A chord with Cmd,
  Ctrl or Alt, or a key that names itself, such as Escape, Tab or an
  arrow, is the keys. Neither marks the device as having a keyboard.
- **A small control's touch band reaches up and down, never sideways,**
  so buttons in a row never take each other's presses.
- **A control drops the double-tap zoom wait and the grey tap flash**
  (`touch-manipulation`, a clear `-webkit-tap-highlight-color`): the press
  scale is the feedback.
- **Layout still follows the width.** Whether things sit in a row or a
  stack depends on the room, with `sm:` and the like: the pointer decides
  density, not arrangement.

## Shared surfaces

What more than one component draws lives in `shared/`, sized by density.

- **The field box** that an Input is typed in and a Select's value shows
  in.
- **The popup:** a layer floating above the page, such as a menu's or a
  select's list. It is no taller than the room beside its trigger, scrolls
  inside itself when it holds more, and scales and fades from its trigger.
- **The item:** a row in a popup, such as a menu item, an option or a
  command.
- **The sheet:** how a Drawer shows on a phone, and a Dialog asked to be
  one there. UI SDK places and moves it, pinned to the bottom edge. It is
  as tall as what it holds, never the whole screen, so the page behind
  stays in sight; on a wide phone it is a column in the middle. It clips
  nothing, so a part of it can reach over its edge, and what it holds goes
  in a body that scrolls, clear of the screen's sides and the home bar.
  Its surface runs on below its bottom edge, so pulled up past open, where
  it gives with tension, no gap opens under it.
- **The actions** that end a dialog or a drawer: stacked full width on a
  narrow screen, the primary one last and nearest the thumb; in a row at
  the end where there is room.
- **A Page and the Header inside it share a context:** whether something
  has scrolled under the header, and where a `bar` Dock moves to from
  `md`. Neither block imports the other.

## Classes

- **Every class is written out whole,** in the component's or block's
  `styles.ts`. Tailwind makes only the classes it can read in the source,
  so a class is never built from pieces.
- **Classes are joined with `cn`,** from the `cn` package, which does what
  shadcn's `clsx` and `tailwind-merge` did together, faster. If it ever
  misbehaves, `tailwind-merge` takes the same config, and only the import
  changes.
- **It is told the text roles.** Otherwise it takes `text-body` for a
  color, and a `text-primary-foreground` after it would drop it. It reads
  the names from the type list, so a new role needs nothing more.
- **It is told the density sizes,** so `h-control` counts as a height and
  a later `h-11` replaces it.
- **A component's classes come first, the app's `className` last,** so
  the app's wins where both set the same thing.

## Not yet

Each waits until components show what they share:

- **Layering:** which layer sits above which.
- **Spacing** beyond Tailwind's 4px steps.
- **Input:** gestures, keys, device and sound move in from `ui/input`
  when the first component needs them.
- **Following the system's light or dark.** A theme is one of the five,
  picked or the app's `defaultTheme`; the runtime keeps no "system" pick.
  It joins when an app here asks for it: a kept `system` pick that the head
  script turns into a theme by `prefers-color-scheme`, and follows.
