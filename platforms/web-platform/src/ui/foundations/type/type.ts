/*
 * How text is set in the new UI: two families, and a scale of roles. A role is
 * where text sits, such as a caption or a page title, and it fixes the
 * size, line height, weight and letter spacing together, so text in one
 * role looks the same everywhere. This list is the source: `type.css` is
 * generated from it.
 */

/** A family of fonts and the stack that names it, first choice first. */
export type FontFamily = {
  /** The Tailwind name: `font-sans`, `font-mono`. */
  readonly name: 'sans' | 'mono';
  readonly title: string;
  readonly stack: ReadonlyArray<string>;
  readonly what: string;
  readonly uses: ReadonlyArray<string>;
};

/**
 * Text in one role. Sizes are in pixels, as a person reads them; the CSS
 * gives the size in rem and the line height without a unit, so both
 * follow the reader's own font size.
 */
export type TextRole = {
  /** The role's Tailwind name: `text-body`. */
  readonly name: string;
  readonly title: string;
  readonly size: number;
  /** The height of one line, in pixels. */
  readonly leading: number;
  readonly weight: number;
  /** Letter spacing, in em. */
  readonly tracking: number;
  /** A few words set in this role on the docs page. */
  readonly sample: string;
  readonly what: string;
  readonly uses: ReadonlyArray<string>;
};

export const FONT_FAMILIES = [
  {
    name: 'sans',
    title: 'Inter',
    stack: [
      "'Inter Variable'",
      "'Inter Fallback'",
      'ui-sans-serif',
      'system-ui',
      'sans-serif',
    ],
    what: 'Every word on screen, from a caption to a page title. Size and weight make the difference between roles, never a second face.',
    uses: ['Body text', 'Headings', 'Buttons', 'Labels'],
  },
  {
    name: 'mono',
    title: 'JetBrains Mono',
    stack: [
      "'JetBrains Mono Variable'",
      'ui-monospace',
      "'SF Mono'",
      'Menlo',
      'monospace',
    ],
    what: 'Text a person may copy or read character by character.',
    uses: ['Code', 'Keys', 'IDs', 'Paths'],
  },
] as const satisfies ReadonlyArray<FontFamily>;

/**
 * The local Arial, sized to take the room Inter takes, so text set in it
 * before Inter arrives moves nothing when Inter swaps in. The metrics are
 * the ones Next.js's font loader computes for Inter.
 */
export const INTER_FALLBACK = {
  family: 'Inter Fallback',
  local: 'Arial',
  ascent: '90.44%',
  descent: '22.52%',
  lineGap: '0%',
  sizeAdjust: '107.12%',
} as const;

export const TEXT_ROLES = [
  {
    name: 'caption',
    title: 'Caption',
    size: 13,
    leading: 18,
    weight: 400,
    tracking: 0,
    sample: 'Edited 3 minutes ago',
    what: 'Small print beside the thing it describes. Nothing on screen is smaller.',
    uses: ['Hints', 'Timestamps', 'Helper text', 'Footnotes'],
  },
  {
    name: 'label',
    title: 'Label',
    size: 14,
    leading: 20,
    weight: 500,
    tracking: 0,
    sample: 'Save changes',
    what: 'Text on and beside controls: dense, and a little heavier so it reads as something to press.',
    uses: ['Buttons', 'Field labels', 'Tabs', 'Menu items'],
  },
  {
    name: 'bar',
    title: 'Bar',
    size: 16,
    leading: 22,
    weight: 600,
    tracking: 0,
    sample: 'Ada-MacBook',
    what: 'The title of a bar, a header or a column: body’s size, heavier and tighter, so one line names what sits under it.',
    uses: ['Bar titles', 'Column headers', 'Sidebar headers'],
  },
  {
    name: 'body',
    title: 'Body',
    size: 16,
    leading: 24,
    weight: 400,
    tracking: 0,
    sample:
      'Text people read in full sentences sits here, at the size the web reads best at.',
    what: 'Anything read in sentences. The size every other role is measured against.',
    uses: ['Paragraphs', 'Descriptions', 'Messages', 'Field text'],
  },
  {
    name: 'lede',
    title: 'Lede',
    size: 20,
    leading: 28,
    weight: 400,
    tracking: 0,
    sample: 'One or two sentences that say what this screen is for.',
    what: 'The opening line under a title, larger than body so it is read first.',
    uses: ['Intro under a title', 'Dialog summary', 'Empty states'],
  },
  {
    name: 'screen',
    title: 'Screen',
    size: 28,
    leading: 34,
    weight: 600,
    tracking: -0.015,
    sample: 'Computers',
    what: 'The large title at the top of a screen’s content, the one its bar shows once it scrolls away. One per screen.',
    uses: ['Large titles'],
  },
  {
    name: 'title',
    title: 'Title',
    size: 36,
    leading: 42,
    weight: 600,
    tracking: -0.02,
    sample: 'Account settings',
    what: 'The name of a page. Well above the lede and heavier, so the two never blur.',
    uses: ['Page titles', 'Large dialog titles'],
  },
  {
    name: 'display',
    title: 'Display',
    size: 48,
    leading: 52,
    weight: 600,
    tracking: -0.03,
    sample: 'Welcome back',
    what: 'The rare moment that should be seen across the room. At most one on a screen.',
    uses: ['Welcome screens', 'Big numbers', 'Hero headings'],
  },
] as const satisfies ReadonlyArray<TextRole>;

/** Every role's name: what goes after `text-`. */
export type TextRoleName = (typeof TEXT_ROLES)[number]['name'];
