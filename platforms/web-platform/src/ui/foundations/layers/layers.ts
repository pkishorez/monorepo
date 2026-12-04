/*
 * Which thing sits over which. A screen has four depths, from the bottom:
 *
 *   1. Page: everything, where an element is unless it names a layer.
 *   2. Sticky: bars pinned over the page while it scrolls under them.
 *   3. Overlay: dims all of the above while a popup is open.
 *   4. Lifted: the control the popup opened from, kept bright above the
 *      dim, beside what it opened.
 *
 * Above them all is the browser's top layer, where UI SDK opens popups,
 * menus, dialogs and toasts: it needs no number, as nothing on the page
 * can cover it. These are the only z-index values the new UI uses;
 * nothing writes one of its own, so nothing covers something else by
 * accident.
 *
 * A z-index counts only inside its stacking context, the nearest
 * ancestor that starts one: `isolation: isolate`, a position with a
 * z-index, a `transform`, `opacity` below 1, a `filter` or
 * `backdrop-filter`, or a fixed or sticky position. The page starts none,
 * so the layers count across all of it. A control inside a context of
 * its own can't be lifted out of it: it is dimmed with the rest, which is
 * the safe way to fail.
 */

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
 * The one ordering inside a component: a pile, like toasts, where each
 * item names its place with `--stack-index`, 0 for the front, and
 * `z-stack` puts the front on top. The pile isolates itself, so its
 * order never meets the layers above.
 */
export const STACK = {
  name: 'stack',
  title: 'Stack',
  size: 100,
  what: 'Items of one isolated pile, the front on top, each placed by its `--stack-index`.',
  uses: ['Toasts'],
} as const;
