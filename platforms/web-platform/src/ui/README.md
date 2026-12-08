# UI

The Web Platform's UI, rebuilt from first principles: foundations first,
structure second, beauty third. The UI it replaces is in
`src/ui-deprecated`, and is deleted once every app has moved over.

Every piece is shown working on the docs site, under web-platform.

## The idea

Any screen a kestack app needs should be buildable from this folder alone.
Nothing is copied from a catalog because a catalog had it: a piece is here
because a screen needed it, and it is documented before anything uses it.

Four parts, the first three each built only from the ones before it:

1. **Foundations.** What everything stands on: the colors and the themes
   that give them values, the theme an app shows and how it switches, the
   type, the density that follows the pointer, the motion, the layers and
   the depth, and `cn`, which joins class names. Every decision behind them, and why, is in
   [foundations/decisions.md](foundations/decisions.md).
2. **Components.** Behavior from [UI SDK](https://ui-sdk.dev)
   (`@ui-sdk/core`, `@ui-sdk/react`), drawn in the foundations. Each is
   imported on its own path: `@kestack/web-platform/ui/components/button`.
3. **Blocks.** A whole interaction a screen drops in, built from the
   components, such as the Gallery. Each is imported on its own path:
   `@kestack/web-platform/ui/blocks/gallery`.
4. **Composition.** How components combine into a screen, in
   [composition.md](composition.md), which the docs site shows as its
   Composition page.

Twenty-five components so far: Button, Menu and Command; Copy button;
Tabs; Field, Input and Select; Date and time picker; Checkbox, Radio group and Switch; Segmented
control; Popover, Dialog and Drawer; Tooltip and Collapsible; Toast and
Spinner; Skeleton and Empty; Badge, Kbd and Scroll area. Fourteen blocks:
the Sidebar, the Header, the Page and the Tab Bar; the Gallery and the List; Code and Markdown;
Chat and the Prompt editor; Status dot, Freshness and Stale banner; the
Thumb Picker.

## Using it

An app on the new UI imports one stylesheet:

```css
@import '@kestack/web-platform/ui/styles.css';
```

and makes its theme, which `document()` puts on `<html>` before the first
paint and `useTheme` reads and switches:

```ts
import { createTheme } from '@kestack/web-platform/ui/foundations';

export const Theme = createTheme({ defaultTheme: 'dark' });
// Start.app({ document: document({ theme: Theme }), … })
// const { theme, scheme, setTheme } = Theme.useTheme();
```

A page still beside the deprecated UI already imports Tailwind through it,
so it adds the fonts and the foundations after it:

```css
@import '@kestack/web-platform/ui-deprecated/theme/global.css';
@import '@kestack/web-platform/ui/fonts.css';
@import '@kestack/web-platform/ui/foundations.css';
```

The foundations' `dark:` then follows the new theme, in place of the
deprecated UI's. A part of a page can show another theme by marking it:

```tsx
<div data-ui-theme="light" className="bg-background text-foreground">
  <p className="text-body">…</p>
</div>
```

The lists behind the CSS, for code that draws or checks them, are
`@kestack/web-platform/ui/foundations`.

## Rules

- **shadcn's names.** Every token is named as shadcn names it, so anything
  written for shadcn reads them. Our values replace shadcn's, never its
  names.
- **TypeScript is the source; CSS is generated.** Each foundation is a
  list in TypeScript. `pnpm generate` writes its CSS, and `pnpm build` runs
  it first. Never edit a generated file: its test fails while it differs
  from what the TypeScript renders.
- **Lift, don't predict.** A value joins the foundations when two
  components need the same one.
- **A theme is only values.** A theme file gives every token a value and
  nothing else; it does not compile when one is missing or extra.
- **No `dark:` in a component.** The theme decides colors through the
  tokens, so a component draws the same classes in every theme. `dark:`
  is for an app's own drawing, such as an illustration.
- **Every surface has its text.** Draw text on `card` in `card-foreground`,
  on `primary` in `primary-foreground`: the token list pairs them.
- **Name a role, never a size.** Text is `text-body` or `text-label`,
  never `text-sm`.
- **When in doubt, don't animate.** When something moves, it uses
  `ease-out`, one of the four durations, and only position, scale and
  opacity.
- **Touch first, then a mouse.** A component is sized for a thumb and
  takes shadcn's sizes under a mouse, through the density utilities
  (`h-control`, `min-h-row`, `text-control`), which follow the pointer on
  their own. Never a width breakpoint for that, and nothing reachable
  only by hover.
- **Apps compose, never restyle.** An app's `className` on a component
  is for placing it only: margin, flex or grid placement, a width in a
  layout. Size, padding, type, color and radius come from variants,
  sizes, props and parts; a missing one is added here. The rule in full
  is in [composition.md](composition.md#compose-dont-restyle).
- **Monospace is for code alone.** Names, paths and versions are sans.
- **Name a layer, never a z-index.** `z-sticky`, `z-overlay` and
  `z-lifted` are the only layers, and `z-stack` orders a pile inside an
  isolated component; a test fails on any other z-index.
- **Join classes with `cn`.** A component's own classes first, then the
  app's `className`, which wins: it is there to place the component,
  never to restyle it.
- **Nothing leaks.** A theme, the families, the text rules and the curves
  apply to the element marked `data-ui-theme` and what is inside it, and
  never to the rest of the page.
- **Import a module's `index.ts`, never a file inside it.** Monoverse
  checks it for all of `ui`: `shared/`, `foundations/`, each component
  folder and each block folder may be imported from beside them, so a
  Dialog imports Button the way an app does. Foundations never import
  components or blocks, and components never import blocks.
- **Apps never import UI SDK.** They import our components; a breaking
  change in its beta then touches this folder alone. A block uses a
  component wherever one fits, and UI SDK's part only where a component's
  looks would have to be undone, as the Gallery does with Dialog.

## Where things are

```
ui/
  styles.css             what an app on the new UI imports: the fonts, Tailwind and its typography plugin, then the foundations
  fonts.css              the two families alone, for a page whose Tailwind comes from the deprecated UI
  composition.md         how components combine into a screen
  shared/                the surfaces several components draw: the field box, the popup, a popup's row, the sheet
  foundations/
    index.ts             the foundations' one way in
    foundations.css      every generated stylesheet, in order, and where Tailwind finds the components
    decisions.md         every decision, and why
    shared/              what the foundations share: the theme attribute, CSS helpers
    tokens/              every color, the themes that give them values, and `dark:`
    theme/               the theme an app shows: kept in a cookie, set before the first paint, switched
    type/                the families and the text roles
    density/             the sizes and the control text that follow the pointer
    motion/              the curves, the durations and the spring
    layers/              which thing sits over which: the only z-index values
    cn/                  joins class names, told the text roles and the sizes
  components/
    button/
      index.ts           the component's one way in
      button.tsx         UI SDK's Button, drawn in the tokens
      styles.ts          every class it draws with, and its variants and sizes as lists the docs read
      tests/
    menu/ command/ copy-button/ tabs/ field/ input/ select/ date-time-picker/ checkbox/
    radio-group/ switch/ segmented-control/ popover/ dialog/ drawer/
    tooltip/ collapsible/ toast/ spinner/ skeleton/ empty/ badge/ kbd/
    scroll-area/         the same shape, one folder each
  blocks/
    gallery/
      index.ts           the block's one way in
      gallery.tsx        Gallery and GalleryItem: the items on the page, and the dialog over it
      styles.ts          every class they draw with
      viewer/            the gallery over the page: the item's flights, zoom, pan, turn and swipes
      tests/
    code/
      code.tsx           Code: source in a quiet box, highlighted, with a copy button
      highlight/         how code looks: its box, GitHub's colors, and Lezer cutting it into words
      diff/              Diff: the lines that changed, as data and drawn a row per line
    markdown/
      markdown.tsx       Markdown: calm prose, a block at a time, its code through Code
      blocks.ts          Markdown cut into top-level blocks, and lists set apart from their labels
      markdown-editor.tsx  MarkdownEditor: the textarea standing in until TipTap is fetched
      editor/            TipTap, fetched by MarkdownEditor: what it knows of Markdown, a paste of Markdown, and the toolbar
      plain.ts           Markdown read as plain words, for a line that previews it
    chat/
      message.tsx        Message, MessageActions and Writing: one message's frame, and the dots while a reply is written
      transcript/        Transcript: the messages near the view drawn, older ones paged in above, the view never moved by itself
      composer.tsx       Composer and ComposerTextarea: the box at a chat's foot, an editor, attachments, chips, Send or Stop
    prompt-editor/
      prompt-editor.tsx  PromptEditor: the textarea standing in until CodeMirror is fetched, and the form field
      picker.tsx         the picker at the caret: UI SDK's Trigger Menu, told what each trigger offers
      files.tsx          files pasted, dropped or picked with PromptAttach, the paperclip, handed on
      editor/            CodeMirror: plain text, Enter as the Composer sends, chips, and the adapter the picker reads it through
```

Each of `tokens/`, `type/` and `motion/` holds its list in TypeScript, a
`css.ts` that renders its stylesheet, and the generated stylesheet. The
generator is `scripts/generate-css.ts`, outside `src`.

## Adding a component

1. Make `components/<name>/` with an `index.ts`, the component, and a
   `styles.ts` holding every class it draws with. Wrap UI SDK's part when
   it has one.
2. Size it with the density utilities (`h-control`, `min-h-item`,
   `text-control`), which are a thumb's size on touch and shadcn's under
   a mouse; tighten padding and gaps with `pointer-fine:`. Write every
   class out whole, so Tailwind finds it. A surface another component
   already draws, like the field box or the popup, comes from `shared/`.
3. Add its rules for combining it to [composition.md](composition.md), and
   a page under Components on the docs site.

## Adding a block

1. Make `blocks/<name>/` with an `index.ts`, the block, and a `styles.ts`.
   Build it from components; reach for UI SDK only where a component
   would have to be undone.
2. It follows every rule above: touch first, tokens, named layers.
3. Add a page under Blocks on the docs site, with every case it handles.

## Adding a theme

1. Copy a file in `foundations/tokens/themes/`, rename it and its `name`,
   and change its values. It does not compile until every token has one.
2. Add it to `THEME_DEFINITIONS` in `themes.ts`.
3. Run `pnpm generate`.

## Exposed as

| Import                                       | What it is                                                                   |
| -------------------------------------------- | ---------------------------------------------------------------------------- |
| `@kestack/web-platform/ui/styles.css`        | The fonts, Tailwind and the foundations, for an app on the new UI            |
| `@kestack/web-platform/ui/foundations.css`   | The foundations alone, beside the deprecated UI                              |
| `@kestack/web-platform/ui/fonts.css`         | The two families alone, beside the deprecated UI                             |
| `@kestack/web-platform/ui/foundations`       | The lists behind the CSS as data, the CSS renderers, `cn`, and `createTheme` |
| `@kestack/web-platform/ui/components/<name>` | One component, such as `button`                                              |
| `@kestack/web-platform/ui/blocks/<name>`     | One block, such as `gallery`                                                 |
| `@kestack/web-platform/ui/composition.md`    | The composition principles, for the docs site                                |

None of these overlaps an `@kestack/web-platform/ui-deprecated/...` path,
so both UIs can be imported at once while apps move over.
