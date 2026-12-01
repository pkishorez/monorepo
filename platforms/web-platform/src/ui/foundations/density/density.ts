/*
 * How big a control is, and its text, by the pointer that reaches it.
 * Touch is the default: a thumb needs 44px, and a field's text 16px so
 * iOS doesn't zoom in. Under a mouse or a trackpad (`pointer: fine`)
 * everything tightens to shadcn's sizes: a control 36px, its text 14px.
 *
 * Each size is a Tailwind spacing value, so one name gives every
 * utility that takes a length: `h-control`, `size-control`,
 * `min-h-row`. The variable behind it changes under a mouse by itself,
 * so a component writes one class, never a `pointer-fine:` pair. The
 * control text is a text role, `text-control`, that changes the same
 * way. This list is the source: `density.css` is generated from it.
 */

/** One size: what goes after `h-`, `size-` or `min-h-`, in pixels by pointer. */
export type Size = {
  readonly name: string;
  readonly title: string;
  /** Under a thumb, and wherever the pointer is unknown. */
  readonly touch: number;
  /** Under a mouse or a trackpad. */
  readonly mouse: number;
  readonly what: string;
  readonly uses: ReadonlyArray<string>;
};

/** How one line of text is set: size and line height in pixels, and weight. */
export type TextSetting = {
  readonly size: number;
  readonly leading: number;
  readonly weight: number;
};

/** A text role that follows the pointer. */
export type PointerTextRole = {
  /** The role's Tailwind name: `text-control`. */
  readonly name: string;
  readonly title: string;
  readonly touch: TextSetting;
  readonly mouse: TextSetting;
  readonly sample: string;
  readonly what: string;
  readonly uses: ReadonlyArray<string>;
};

export const SIZES = [
  {
    name: 'control',
    title: 'Control',
    touch: 44,
    mouse: 36,
    what: 'A standard control: a button, a field, a tab, and the square of an icon button.',
    uses: ['Button', 'Icon button', 'Input', 'Select', 'Tabs'],
  },
  {
    name: 'control-sm',
    title: 'Small control',
    touch: 40,
    mouse: 32,
    what: 'A smaller control where several sit close. On touch a band reaches 44px around it.',
    uses: ['Small button', 'Small icon button', 'Pill tabs'],
  },
  {
    name: 'control-xs',
    title: 'Extra small control',
    touch: 28,
    mouse: 28,
    what: 'The smallest control, inline beside text. On touch a band reaches 44px around it.',
    uses: ['Extra small button', 'A tag’s action'],
  },
  {
    name: 'item',
    title: 'Item',
    touch: 44,
    mouse: 32,
    what: 'A row in a popup or a nav: a whole target under a thumb, shadcn’s 32px under a mouse.',
    uses: ['Menu items', 'Select options', 'Commands', 'Nav links'],
  },
  {
    name: 'row',
    title: 'Row',
    touch: 44,
    mouse: 36,
    what: 'The least height of a list row of one line, as tall as a control.',
    uses: ['List rows', 'A row with a checkbox'],
  },
  {
    name: 'row-2',
    title: 'Row of two lines',
    touch: 56,
    mouse: 48,
    what: 'The least height of a list row of two lines: a title over a caption.',
    uses: ['List rows with a caption', 'A row with a 36px glyph'],
  },
] as const satisfies ReadonlyArray<Size>;

/** Every size's name: what goes after `h-`, `size-` or `min-h-`. */
export type SizeName = (typeof SIZES)[number]['name'];

export const CONTROL_TEXT = {
  name: 'control',
  title: 'Control',
  touch: { size: 16, leading: 24, weight: 400 },
  mouse: { size: 14, leading: 20, weight: 400 },
  sample: 'ada@example.com',
  what: 'Text inside a control or a row: what is typed, picked or listed. 16px on touch, so iOS never zooms into a field; 14px under a mouse, as shadcn sets it.',
  uses: [
    'Field text',
    'Menu items',
    'Select options',
    'Row titles',
    'Nav links',
  ],
} as const satisfies PointerTextRole;
