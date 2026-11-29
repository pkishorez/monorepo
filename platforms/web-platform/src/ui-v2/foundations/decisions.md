# Foundations: decisions

Every decision about UI v2's foundations, and why it was made. Add a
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
- **Nothing leaks.** Everything that could clash with the old UI applies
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
  which the old UI already sets on `<html>`.
- **No `dark:` in a component.** The theme decides colors through the
  tokens, so a component draws the same classes in every theme.
- **One corner radius per theme.** `rounded-sm` to `rounded-4xl` are
  multiples of it, so a theme rounds everything at once.
- **Most values are still shadcn's.** They get tuned once real
  components show where they look wrong.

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
- **Two families: Inter and JetBrains Mono,** the same the old UI uses.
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
- **Fields are 16px on touch screens,** so iOS does not zoom in. The
  field component owns this, on the pointer, never on a width
  breakpoint.
- **Reading columns stop near 65 characters,** with `max-w-prose`.

## Not yet

Each waits until components show what they share:

- **Sizing:** control heights, touch targets, icon sizes.
- **Depth:** shadows and elevation.
- **Layering:** which layer sits above which.
- **Spacing** beyond Tailwind's 4px steps.
- **Input:** gestures, keys, device and sound move in from `ui/input`
  when the first component needs them.
- **Preloading Inter** for an app on UI v2 alone. The old UI's
  `FontPreload` does it for now.
