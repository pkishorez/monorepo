/*
 * How far a thing stands off the page, and the thinnest line there is.
 * A shadow is only for what floats: a sheet over the page, a screen
 * sliding back over the one below it, a drawer from the side. Each is one
 * depth cue, never a shadow and a border and a tint at once. In a dark
 * theme a shadow is lost on the dark under it, so each one there is a
 * 1px ring of light instead; the edge adds a short black shadow, as the
 * page it marks moves aside. This list is the source: `depth.css`
 * is generated from it.
 */

export type Elevation = {
  /** What goes after `shadow-`, and after `--elevation-`. */
  readonly name: 'sheet' | 'edge' | 'drawer';
  readonly title: string;
  /** The `box-shadow` in a light theme. */
  readonly light: string;
  /** The `box-shadow` in a dark theme: a ring, with a short shadow only where a ring alone is lost. */
  readonly dark: string;
  readonly what: string;
  readonly uses: ReadonlyArray<string>;
};

export const ELEVATIONS = [
  {
    name: 'sheet',
    title: 'Sheet',
    light:
      '0 0 0 1px oklch(0 0 0 / 0.06), 0 8px 24px -8px oklch(0 0 0 / 0.16), 0 24px 48px -12px oklch(0 0 0 / 0.18)',
    dark: '0 0 0 1px oklch(1 0 0 / 0.09)',
    what: 'A layer floating over the page, all round.',
    uses: ['Sheets', 'Floating panels'],
  },
  {
    name: 'edge',
    title: 'Edge',
    light:
      '-1px 0 0 oklch(0 0 0 / 0.06), -12px 0 32px -8px oklch(0 0 0 / 0.14)',
    dark: '0 0 0 1px oklch(1 0 0 / 0.14), -12px 0 28px -4px oklch(0 0 0 / 0.8)',
    what: 'The left edge of a page pushed aside, over what it uncovers. In a dark theme a brighter ring and a short black shadow: the page has moved far enough that a faint ring alone reads as nothing happening.',
    uses: ['The page beside an open drawer on a phone'],
  },
  {
    name: 'drawer',
    title: 'Drawer',
    light: '16px 0 48px -12px oklch(0 0 0 / 0.45)',
    dark: '1px 0 0 oklch(1 0 0 / 0.09)',
    what: 'The right edge of a drawer out from the left, over a dimmed page.',
    uses: ['A sidebar drawer on a phone'],
  },
] as const satisfies ReadonlyArray<Elevation>;

/**
 * The thinnest line: one CSS pixel, or half of one on a screen with two
 * device pixels or more to it, where a whole one reads heavy. For
 * dividers, as `border-(length:--hairline)`.
 */
export const HAIRLINE = {
  token: 'hairline',
  width: '1px',
  dense: '0.5px',
  density: '2dppx',
} as const;
