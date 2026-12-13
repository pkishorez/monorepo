/** A corner's role: what it rounds, and how it is drawn from the theme's one radius. */
export type Corner = {
  /** What goes after `rounded-`, and after `--radius-`. */
  readonly name: 'control' | 'surface' | 'inset' | 'card' | 'sheet';
  readonly title: string;
  /** Its value, from `--radius`, the theme's one corner. */
  readonly value: string;
  /** Its value in px for a theme whose `--radius` is `radius` px. */
  readonly px: (radius: number) => number;
  /** The role it sits inside, with the gap between them, when it nests. */
  readonly inside?: { readonly role: Corner['name']; readonly gap: number };
  readonly what: string;
  readonly uses: ReadonlyArray<string>;
};

/** The gap a surface leaves around its rows, `p-1`. */
export const SURFACE_GAP_PX = 4;

/** The gap a row or control leaves around what it holds, `px-2`. */
export const INSET_GAP_PX = 8;

/** The least an inset corner is, so a small thing is never sharp. */
export const INSET_FLOOR_PX = 3;

export const CORNERS = [
  {
    name: 'control',
    title: 'Control',
    value: 'var(--radius)',
    px: (r) => r,
    inside: { role: 'surface', gap: SURFACE_GAP_PX },
    what: 'What is pressed or typed in: the theme’s one corner, as it is.',
    uses: [
      'Buttons under a mouse',
      'Fields',
      'Menu, list and sidebar rows',
      'Line tabs',
      'Segmented options',
    ],
  },
  {
    name: 'surface',
    title: 'Surface',
    value: `calc(var(--radius) + ${SURFACE_GAP_PX / 16}rem)`,
    px: (r) => r + SURFACE_GAP_PX,
    what: 'What holds controls a few pixels in: a control’s corner and the gap, so the two curves share a centre.',
    uses: ['Menus', 'Popovers', 'Selects', 'The command palette', 'Toasts'],
  },
  {
    name: 'inset',
    title: 'Inset',
    value: `max(calc(var(--radius) - ${INSET_GAP_PX / 16}rem), ${INSET_FLOOR_PX / 16}rem)`,
    px: (r) => Math.max(r - INSET_GAP_PX, INSET_FLOOR_PX),
    inside: { role: 'control', gap: INSET_GAP_PX },
    what: 'What sits inside a control or a row: a control’s corner less the gap, and never sharp. Anything under about 40px takes it, so a round theme never turns a small tile into a blob.',
    uses: [
      'A theme’s preview in its row',
      'A thumbnail in a row',
      'A key',
      'An icon tile',
    ],
  },
  {
    name: 'card',
    title: 'Card',
    value: 'calc(var(--radius) * 1.4)',
    px: (r) => r * 1.4,
    what: 'Content that sits on the page by itself, nested in nothing round.',
    uses: ['Pictures', 'Cards', 'Code', 'Banners'],
  },
  {
    name: 'sheet',
    title: 'Sheet',
    value: 'calc(var(--radius) * 1.8)',
    px: (r) => r * 1.8,
    what: 'A large layer over the page, with 16px or more inside it, so what it holds is rounded on its own.',
    uses: ['Dialogs', 'Large panels'],
  },
] as const satisfies ReadonlyArray<Corner>;
