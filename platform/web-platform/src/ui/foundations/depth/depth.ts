export type Elevation = {
  /** What goes after `shadow-`, and after `--elevation-`. */
  readonly name: 'popup' | 'sheet' | 'edge' | 'drawer';
  readonly title: string;
  /** The `box-shadow` in a light theme. */
  readonly light: string;
  /** The `box-shadow` in a dark theme: an edge of light, and a black shadow several times stronger than the light theme's. */
  readonly dark: string;
  readonly what: string;
  readonly uses: ReadonlyArray<string>;
};

export const ELEVATIONS = [
  {
    name: 'popup',
    title: 'Popup',
    light:
      '0 10px 15px -3px oklch(0 0 0 / 0.1), 0 4px 6px -4px oklch(0 0 0 / 0.1)',
    dark: 'inset 0 1px 0 oklch(1 0 0 / 0.06), 0 2px 6px oklch(0 0 0 / 0.4), 0 12px 32px -4px oklch(0 0 0 / 0.7)',
    what: 'What floats over the page with a border of its own.',
    uses: ['Menus', 'Dialogs', 'Toasts', 'The tab bar'],
  },
  {
    name: 'sheet',
    title: 'Sheet',
    light:
      '0 0 0 1px oklch(0 0 0 / 0.06), 0 8px 24px -8px oklch(0 0 0 / 0.16), 0 24px 48px -12px oklch(0 0 0 / 0.18)',
    dark: '0 0 0 1px oklch(1 0 0 / 0.09), 0 8px 24px -8px oklch(0 0 0 / 0.6), 0 24px 48px -12px oklch(0 0 0 / 0.8)',
    what: 'A layer floating over the page, all round.',
    uses: ['Sheets', 'Floating panels'],
  },
  {
    name: 'edge',
    title: 'Edge',
    light:
      '-1px 0 0 oklch(0 0 0 / 0.06), -12px 0 32px -8px oklch(0 0 0 / 0.14)',
    dark: '0 0 0 1px oklch(1 0 0 / 0.14), -12px 0 28px -4px oklch(0 0 0 / 0.8)',
    what: 'The left edge of a page pushed aside, over what it uncovers. In a dark theme its ring is brighter, since the page has moved far enough that a faint one reads as nothing happening.',
    uses: ['The page beside an open drawer on a phone'],
  },
  {
    name: 'drawer',
    title: 'Drawer',
    light: '16px 0 48px -12px oklch(0 0 0 / 0.45)',
    dark: '1px 0 0 oklch(1 0 0 / 0.09), 16px 0 48px -12px oklch(0 0 0 / 0.8)',
    what: 'The right edge of a drawer out from the left, over a dimmed page.',
    uses: ['A sidebar drawer on a phone'],
  },
] as const satisfies ReadonlyArray<Elevation>;

/**
 * The thinnest line, for dividers, as `border-(length:--hairline)`.
 *
 * One CSS pixel, or half of one on a screen with two device pixels or more
 * to it, where a whole one reads heavy.
 */
export const HAIRLINE = {
  token: 'hairline',
  width: '1px',
  dense: '0.5px',
  density: '2dppx',
} as const;
