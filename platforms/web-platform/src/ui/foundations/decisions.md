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
- **Nothing leaks.** Everything that could clash with the deprecated UI applies
  only to an element marked `data-ui-theme` and what is inside it. New
  names, such as `text-body`, are global, because nothing else uses them.

## Colors

- **shadcn's names, our values.** Every token is named as shadcn names
  it, so anything written for shadcn reads it.
- **Every surface has its text color**, paired in the token list:
  `card` with `card-foreground`, `primary` with `primary-foreground`.
- **Primary is neutral.** The main action is near black in light themes
  and near white in dark ones, at most tinted toward the theme's own hue;
  color is kept for meaning.
- **The sidebar has its own color.** `sidebar-primary` is the one place
  a theme shows a hue: blue in light and dark, terracotta in paper, cyan
  in midnight, lime in forest.
- **Card and popover are separate tokens** even where their values
  match: a card sits in the page, a popover floats above it, and a theme
  may set them apart. Midnight and forest lift the popover above the
  card.
- **Five themes:** `light`, `dark`, `paper`, `midnight` and `forest`.
  A theme is only values, for colors and the corner radius; it does not
  compile until it gives every token one.
- **Themes apply through `data-ui-theme`,** not `.dark` or `data-theme`,
  which the deprecated UI already sets on `<html>`.
- **No `dark:` in a component.** The theme decides colors through the
  tokens, so a component draws the same classes in every theme.
- **`dark:` follows the scheme, for an app's own drawing.** Inside any
  theme whose scheme is dark, generated from the theme list, so a new
  dark theme needs nothing more. An illustration or a canvas may need it;
  a component never does.
- **One corner radius per theme.** `rounded-sm` to `rounded-4xl` are
  multiples of it, so a theme rounds everything at once.
- **Light and dark take paper's corners, 6px,** not shadcn's 10px: crisper,
  so controls read as tools rather than soft cards. Midnight and forest
  keep rounder corners of their own.
- **Most values are still shadcn's.** They get tuned once real
  components show where they look wrong.

## The theme an app shows

- **One theme per page, on `<html>`.** `createTheme` makes it; a part of
  the page may still show another by marking itself.
- **Kept in a cookie, read in the browser.** A static page is cached for
  everyone, so the server never draws a theme; the script in the head
  reads the cookie and marks `<html>` before the first paint. A cookie,
  not local storage, so every app on one domain can share the pick.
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
- **On iOS Safari, a switch fades the new theme in.** iOS 26 Safari
  ignores `theme-color` and reads its status bar's color from the page
  once, again only when a large opaque fixed layer appears: a new
  background on `<html>` left the bar the old theme's color until a
  drawer opened. So there a switch covers the page in the new background,
  in the browser's top layer, and fades it out over 200ms on the Out
  curve; Safari reads the cover, and the reader sees the new theme fade
  in. Other browsers swap at once, as above. It is an opacity fade alone,
  so it stays under reduced motion.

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
- **Two families: Inter and JetBrains Mono,** the same the deprecated UI uses.
  Roles differ by size and weight, never by a second sans.
- **Every theme uses the same families.** A theme is colors and corners;
  a font per theme can come later if one needs it.
- **Inter loads with a fallback sized to match it,** the local Arial with
  Inter's metrics, so a late swap moves nothing.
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
  so the deprecated UI keeps Tailwind's own outside it.

- **A pressed tab moves its panels on a spring.** The browser's smooth
  scroll keeps its own slow pace, and `ease-out` and `ease-in-out` were
  tried in its place. The spring starts still, never bounces, and is
  within 5% of the tab in 250ms, the panel duration, rather than
  `SPRING`'s 0.5s, which felt slow for something pressed this often. The
  tab's mark rides on it. A swipe stays the browser's own: taking over
  its release to finish it on the same spring was tried, and swiping felt
  worse for it.
- **Hover and color changes use `transition-colors` as it is:** 150ms
  on Tailwind's soft default curve. Constant motion, like a spinner, uses
  `ease-linear`.
- **Four durations, Tailwind's own classes:** `duration-150` for hover
  and press, `duration-200` for tooltips, menus, toasts and a switch's
  thumb, which travels further than a press,
  `duration-250` for dialogs, drawers and sheets, `duration-350` for
  pages. Nothing in a product screen passes 300ms but a page.
- **Durations need no CSS of their own.** Tailwind's `duration-*` classes
  are already the numbers; the decision is only which four are used.
- **An exit takes the step below its entrance:** a 250ms dialog leaves in
  200ms, 20 to 30% quicker, as the skill asks. Press, at 150ms, stays at
  150ms.
- **One spring for anything that follows a finger,** from Motion:
  `{ type: 'spring', visualDuration: 0.2, bounce: 0 }`. A spring carries
  on from the finger's speed, where a curve starts again from rest. No
  bounce in product screens. It was 0.5s until the Gallery used it: a
  photo flying open over half a second, or even a third of one, felt
  heavy beside iOS Photos, which is done in about 200ms, and nothing else
  used the spring yet.
- **Move only position, scale and opacity.** Never width, height or
  margins.
- **A press on a disabled control shakes it:** 4px side to side, each
  swing smaller, in 250ms, so it says "not now" without a word. It is a
  one-off animation from `shared/`, used by Button, Switch, Checkbox,
  Radio and Select, and it doesn't play under reduced motion.
- **Never enter from nothing:** start at 95% scale and transparent, never
  `scale-0`. Scale from where the layer came from, such as its button.
- **Things that move together share duration and curve,** like a dialog
  and its backdrop.
- **Open and close with transitions, not keyframes,** so a reversal
  midway turns smoothly back. Keyframes are for what always runs to the
  end, such as a spinner.
- **Nothing animates on first load.** What is already in place appears.
- **Reduced motion is always honored.** Movement goes and fades stay:
  `motion-safe:` for movement, `motion-reduce:` to take it out, and
  `MotionConfig reducedMotion="user"` around Motion, and a check of
  `useReducedMotion()` before any animation started by hand with
  `animate()`, which `MotionConfig` does not reach.
- **Press feedback is a recipe, not a foundation.** A press that scales to
  97% is decided in the button, and lifted here if a second component
  wants it.

## Layers

- **Four depths, named, and nothing else.** Page (0, no class), sticky
  bars (`z-sticky`), the overlay that dims the page while a popup is open
  (`z-overlay`), and the control the popup opened from, lifted above the
  dim (`z-lifted`). No component or app writes a z-index of its own; a
  test fails if one appears in the new UI.
- **Popups take no layer.** UI SDK opens them in the browser's top layer,
  above every z-index, so they need no number and no layer can cover
  them.
- **The page starts no stacking context,** so the layers count across all
  of it. A control inside a context of its own can't be lifted, and is
  dimmed with the rest: the safe way to fail.
- **One order inside a component: a pile.** A component that piles its
  parts, like toasts, isolates itself, and each part gives its place as
  `--stack-index`; `z-stack` puts the front on top.
- **The dim is black at 50% over the page blurred by 6px,** in every
  theme, like a shadow, not a token. Black at 40% alone was too faint to
  set the page aside, above all in the dark themes, where black on
  near-black barely shows; the blur does that in any theme. One dim,
  in `shared/`, behind every popup that holds the page still: a popover,
  a select, a dialog and a sheet.
- **The blur fades in with the dark,** from sharp and clear, on the
  popup's own timing, so the page softens rather than snapping out of
  focus. Behind a sheet, UI SDK fades the dim as it moves, and its blur
  fades with it.
- **The dim's black is an image, not a background color,** and so is the
  black behind the Sidebar's drawer. iOS 26 Safari colors its status bar
  and the strip under its toolbar from the background color of a fixed
  element at the screen's edge, painted solid: a dim drawn as a color
  turned both bars black while the page showed through it grey. An image
  gives Safari no color to take, so the bars keep the page's own. They
  are not dimmed with the page; Safari can't show a see-through color
  there.

## Depth

- **A shadow is only for what floats,** and it is its one depth cue:
  three elevations, `sheet`, `edge` and `drawer`, each a `shadow-*`
  utility over an `--elevation-*` variable. They came with the first
  two users: a sidebar's drawer, and a stacked screen that slides back
  over the one below it.
- **In a dark theme each is a 1px ring of light,** since a shadow is lost
  on the dark under it.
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
  writes one class, never a `pointer-fine:` pair.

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
  color on hover, press and highlight, 8% while current. `accent` was
  3% in light and 12% in dark, a jump; a mix of the text color is as
  faint in both. Text keeps its color.
- **Layout still follows the width.** Whether things sit in a row or a
  stack depends on the room, with `sm:` and the like: the pointer decides
  density, not arrangement.

## Classes

- **Classes are joined with `cn`,** from the `cn` package, which does what
  shadcn's `clsx` and `tailwind-merge` did together, faster. If it ever
  misbehaves, `tailwind-merge` takes the same config, and only the import
  changes.
- **It is told the text roles.** Otherwise it takes `text-body` for a
  color, and a `text-primary-foreground` after it would drop it. It reads
  the names from the type list, so a new role needs nothing more.
- **A component's classes come first, the app's `className` last,** so
  the app's wins where both set the same thing.

## Not yet

Each waits until components show what they share:

- **Layering:** which layer sits above which.
- **Spacing** beyond Tailwind's 4px steps.
- **Input:** gestures, keys, device and sound move in from `ui/input`
  when the first component needs them.
- **Preloading Inter** for an app on the new UI alone. The deprecated UI's
  `FontPreload` does it for now.
