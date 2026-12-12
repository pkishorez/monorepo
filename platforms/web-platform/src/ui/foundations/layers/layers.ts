export type Layer = {
  /** What goes after `z-`; the page needs no class. */
  readonly name: 'page' | 'sticky' | 'overlay' | 'lifted';
  readonly title: string;
  readonly z: number;
  readonly what: string;
  readonly uses: ReadonlyArray<string>;
};

export const LAYERS = [
  {
    name: 'page',
    title: 'Page',
    z: 0,
    what: 'Everything. An element is here unless it names a layer, so nothing needs the class.',
    uses: ['Content', 'Cards', 'Fields'],
  },
  {
    name: 'sticky',
    title: 'Sticky',
    z: 10,
    what: 'Bars pinned over the page while it scrolls under them.',
    uses: ['Header', 'Sidebar', 'Toolbar'],
  },
  {
    name: 'overlay',
    title: 'Overlay',
    z: 20,
    what: 'Dims everything below, sticky bars too, while a popup is open.',
    uses: ['Behind an open Select', 'Behind an open Popover'],
  },
  {
    name: 'lifted',
    title: 'Lifted',
    z: 30,
    what: 'The control a popup opened from, kept bright above the dim, beside what it opened.',
    uses: ['An open Select’s box', 'An open Popover’s trigger'],
  },
] as const satisfies ReadonlyArray<Layer>;

export type LayerName = (typeof LAYERS)[number]['name'];

/**
 * The one ordering inside a component: a pile, such as toasts.
 *
 * Each item names its place with `--stack-index`, 0 for the front, and
 * `z-stack` puts the front on top. The pile isolates itself, so its order
 * never meets the layers above.
 */
export const STACK = {
  name: 'stack',
  title: 'Stack',
  size: 100,
  what: 'Items of one isolated pile, the front on top, each placed by its `--stack-index`.',
  uses: ['Toasts'],
} as const;
