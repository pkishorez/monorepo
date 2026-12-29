/** One color: its token, the token for text on it, what it is and where it goes. */
export type Swatch = {
  readonly title: string;
  /** The token's name, without the leading `--`. */
  readonly token: string;
  /** The token for text drawn on this one, when it is a surface. */
  readonly text?: string;
  /** For a line, the surface it is drawn on, the page when left out. */
  readonly surface?: string;
  readonly what: string;
  readonly uses: ReadonlyArray<string>;
};

/**
 * Swatches read together.
 *
 * `fill` is a surface, `line` an edge or ring, `series` a chart color and
 * `radius` the corner size.
 */
export type TokenGroup = {
  readonly title: string;
  readonly kind: 'fill' | 'line' | 'series' | 'radius';
  readonly about: string;
  readonly swatches: ReadonlyArray<Swatch>;
};

const GROUPS = [
  {
    title: 'Page',
    kind: 'fill',
    about: 'The canvas every screen starts on, and the text on it.',
    swatches: [
      {
        title: 'Background',
        token: 'background',
        text: 'foreground',
        what: 'The page itself. Everything else sits on top of it.',
        uses: ['Page', 'App shell', 'Full-screen views', 'Body text'],
      },
    ],
  },
  {
    title: 'Surfaces',
    kind: 'fill',
    about: 'Areas that sit above the page, each with its own text color.',
    swatches: [
      {
        title: 'Card',
        token: 'card',
        text: 'card-foreground',
        what: 'A surface raised one step above the page.',
        uses: ['Cards', 'Panels', 'Settings sections', 'Grouped lists'],
      },
      {
        title: 'Popover',
        token: 'popover',
        text: 'popover-foreground',
        what: 'A layer that floats above everything else.',
        uses: ['Menus', 'Popovers', 'Tooltips', 'Select lists', 'Command menu'],
      },
    ],
  },
  {
    title: 'Actions',
    kind: 'fill',
    about: 'What a person can press, by how much it matters.',
    swatches: [
      {
        title: 'Primary',
        token: 'primary',
        text: 'primary-foreground',
        what: 'The one main action on a screen. Use it once per view.',
        uses: ['Main button', 'Checked switch', 'Checked box', 'Active tab'],
      },
      {
        title: 'Secondary',
        token: 'secondary',
        text: 'secondary-foreground',
        what: 'A softer action that sits beside the main one.',
        uses: ['Second button', 'Badges', 'Filter chips'],
      },
      {
        title: 'Destructive',
        token: 'destructive',
        what: 'Danger: deleting, or anything that can’t be undone.',
        uses: ['Delete button', 'Error text', 'Invalid field'],
      },
    ],
  },
  {
    title: 'Status',
    kind: 'fill',
    about:
      'How something is, in a dot, an icon or a few words. Destructive is the third one: it failed.',
    swatches: [
      {
        title: 'Success',
        token: 'success',
        what: 'It runs, or it worked. Small, and never a surface.',
        uses: ['Online dot', 'Saved check mark'],
      },
      {
        title: 'Warning',
        token: 'warning',
        what: 'It waits for a person to do something. Small, and never a surface.',
        uses: ['Update available', 'Needs a sign-in'],
      },
      {
        title: 'Staging',
        token: 'staging',
        what: 'This is not production. A thin line, never a surface or a word.',
        uses: ['The line at the top of a staging app'],
      },
    ],
  },
  {
    title: 'Highlights',
    kind: 'fill',
    about: 'What steps back, and what is under the pointer.',
    swatches: [
      {
        title: 'Muted',
        token: 'muted',
        text: 'muted-foreground',
        what: 'A quiet fill for what should step back. Its text color is the quiet text everywhere.',
        uses: [
          'Disabled fields',
          'Skeletons',
          'Hints and captions',
          'Timestamps',
        ],
      },
      {
        title: 'Accent',
        token: 'accent',
        text: 'accent-foreground',
        what: 'The highlight under the pointer or the keyboard.',
        uses: [
          'Hovered menu item',
          'Hovered row',
          'Picked option',
          'Ghost button hover',
        ],
      },
    ],
  },
  {
    title: 'Lines',
    kind: 'line',
    about: 'Edges between things, and where the keyboard is.',
    swatches: [
      {
        title: 'Border',
        token: 'border',
        what: 'The everyday line between and around things.',
        uses: ['Card edges', 'Dividers', 'Table rows'],
      },
      {
        title: 'Input',
        token: 'input',
        what: 'The edge of anything you type into or pick from.',
        uses: ['Text fields', 'Selects', 'Checkbox outline'],
      },
      {
        title: 'Ring',
        token: 'ring',
        what: 'Shows where the keyboard is. Never shown for a mouse.',
        uses: ['Focused button', 'Focused field', 'Focused link'],
      },
    ],
  },
  {
    title: 'Charts',
    kind: 'series',
    about: 'Five colors for the series of a chart, used in this order.',
    swatches: [
      {
        title: 'Series 1',
        token: 'chart-1',
        what: 'The first series of a chart.',
        uses: ['Bars', 'Lines', 'Areas', 'Legends'],
      },
      {
        title: 'Series 2',
        token: 'chart-2',
        what: 'The second series of a chart.',
        uses: ['Bars', 'Lines', 'Areas', 'Legends'],
      },
      {
        title: 'Series 3',
        token: 'chart-3',
        what: 'The third series of a chart.',
        uses: ['Bars', 'Lines', 'Areas', 'Legends'],
      },
      {
        title: 'Series 4',
        token: 'chart-4',
        what: 'The fourth series of a chart.',
        uses: ['Bars', 'Lines', 'Areas', 'Legends'],
      },
      {
        title: 'Series 5',
        token: 'chart-5',
        what: 'The fifth series of a chart.',
        uses: ['Bars', 'Lines', 'Areas', 'Legends'],
      },
    ],
  },
  {
    title: 'Sidebar',
    kind: 'fill',
    about: 'The app’s sidebar has its own set, so it can differ from the page.',
    swatches: [
      {
        title: 'Sidebar',
        token: 'sidebar',
        text: 'sidebar-foreground',
        what: 'The sidebar behind its items.',
        uses: ['Sidebar', 'Navigation rail'],
      },
      {
        title: 'Sidebar primary',
        token: 'sidebar-primary',
        text: 'sidebar-primary-foreground',
        what: 'The sidebar’s own color: its main action, or the current place.',
        uses: ['Current page', 'New item button'],
      },
      {
        title: 'Sidebar accent',
        token: 'sidebar-accent',
        text: 'sidebar-accent-foreground',
        what: 'The sidebar item under the pointer.',
        uses: ['Hovered item', 'Open group'],
      },
    ],
  },
  {
    title: 'Sidebar lines',
    kind: 'line',
    about: 'The sidebar’s own edges and focus ring.',
    swatches: [
      {
        title: 'Sidebar border',
        token: 'sidebar-border',
        surface: 'sidebar',
        what: 'Lines inside and along the sidebar.',
        uses: ['Sidebar edge', 'Group dividers'],
      },
      {
        title: 'Sidebar ring',
        token: 'sidebar-ring',
        surface: 'sidebar',
        what: 'Where the keyboard is, inside the sidebar.',
        uses: ['Focused sidebar item'],
      },
    ],
  },
  {
    title: 'Shape',
    kind: 'radius',
    about: 'How round corners are. Every size is drawn from this one value.',
    swatches: [
      {
        title: 'Radius',
        token: 'radius',
        what: 'The theme’s one corner. Components round with its roles, rounded-control, -surface, -inset, -card and -sheet, never a size.',
        uses: ['Buttons', 'Fields', 'Cards', 'Menus'],
      },
    ],
  },
] as const satisfies ReadonlyArray<TokenGroup>;

type NamesOf<S> = S extends { readonly token: infer T; readonly text: infer X }
  ? T | X
  : S extends { readonly token: infer T }
    ? T
    : never;

/** Every token's name: what a theme must give a value, and nothing more. */
export type TokenName = NamesOf<(typeof GROUPS)[number]['swatches'][number]>;

export const TOKEN_GROUPS: ReadonlyArray<TokenGroup> = GROUPS;

/** Every token's name, fills and the text on them, in the order the groups list them. */
export const TOKENS = TOKEN_GROUPS.flatMap((group) =>
  group.swatches.flatMap((swatch) =>
    swatch.text ? [swatch.token, swatch.text] : [swatch.token],
  ),
) as ReadonlyArray<TokenName>;

/**
 * One theme: its name, whether it is light or dark for the browser, what
 * it looks like, and a value for every token.
 */
export type ThemeDefinition<Name extends string = string> = {
  readonly name: Name;
  readonly scheme: 'light' | 'dark';
  readonly about: string;
  readonly values: Readonly<Record<TokenName, string>>;
};
