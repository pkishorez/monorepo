import { cn } from '../../foundations/index.ts';

/*
 * Every class Tabs draws with, in three looks. `pill`, the default, sits
 * the tabs in a round muted track and marks the selected one with a round
 * pill of the page's color. `line` is a row of tabs on a hairline that
 * runs the full width, the selected tab underlined, for tabs that are the
 * top edge of the content under them. `highlight` marks it with a pill
 * of the primary color.
 *
 * Either mark is drawn once, under every tab, and moved by the motion in
 * `motion.ts`: it never jumps from one tab to the next, it travels.
 *
 * Each tab's label is drawn twice: muted, and over it a copy in the
 * selected color, clipped to the mark (`clip-path: inset()`). Where the
 * mark is, a label is in the selected color; where it isn't, muted; and a
 * label the mark is crossing is split cleanly at the mark's edge, half in
 * each, never a blend of the two. The motion writes each tab's clip as
 * `--tab-clip-left` and `--tab-clip-right`.
 *
 * When the tabs don't fit, the row scrolls, and fades out at an end with
 * more tabs past it (`mask-image`), by as much as is left to scroll there,
 * up to 24px: at the end itself, nothing is faded. The motion writes how
 * much as `--tabs-fade-left` and `--tabs-fade-right`.
 *
 * When the panels swipe, the swipe moves the mark and the clips, frame by
 * frame, so nothing transitions: the row is marked `data-tracking`. So
 * does a finger scrubbing a row that fits, once it moves; the press that
 * brings the mark to it transitions. With no panels to swipe, the mark and the clips change together, on the
 * in-out curve in 200ms, as the panels glide to a pressed tab: something
 * on screen that moves.
 */

/** A look: what holds the row, the row, its mark, one tab and its selected copy. */
export type TabsLook = {
  readonly frame: string;
  readonly list: string;
  readonly indicator: string;
  readonly tab: string;
  readonly selected: string;
};

export type TabsVariant = 'line' | 'pill' | 'highlight';

// The row that scrolls, inside its frame: what the mark is placed in.
// It scrolls sideways only, fades out at an end with more past it, shows
// no scrollbar, and stops at its ends rather than bounce past them.
const LIST = cn(
  'group/tabs-list relative flex min-w-0 grow overflow-x-auto overflow-y-hidden overscroll-x-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
  '[mask-image:linear-gradient(to_right,transparent,black_var(--tabs-fade-left,0px),black_calc(100%-var(--tabs-fade-right,0px)),transparent)]',
);

const MOVES =
  'duration-200 ease-in-out group-data-tracking/tabs-list:transition-none motion-reduce:transition-none';

const INDICATOR = cn(
  'pointer-events-none absolute left-0 w-0 opacity-0 data-visible:opacity-100',
  'transition-[translate,width,opacity]',
  MOVES,
);

// Every tab is `relative`, so it paints over the mark, which comes first,
// and holds its selected copy.
const TAB = cn(
  'relative inline-flex shrink-0 grow items-center justify-center gap-2 text-label whitespace-nowrap text-muted-foreground select-none outline-none',
  'not-data-disabled:hover:text-foreground',
  'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
  'data-disabled:cursor-not-allowed data-disabled:opacity-50',
  'touch-manipulation [-webkit-tap-highlight-color:transparent]',
  '[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
);

// The label again, laid out as the tab lays out its own, over it, and
// clipped to where the mark is. Until the motion has placed it, it is
// clipped away.
const SELECTED = cn(
  'pointer-events-none absolute inset-0 inline-flex items-center justify-center gap-[inherit] rounded-[inherit] [padding:inherit]',
  '[clip-path:inset(0_var(--tab-clip-right,100%)_0_var(--tab-clip-left,0px)_round_var(--tab-clip-round,0px))]',
  'transition-[clip-path]',
  MOVES,
);

export const TABS_LOOKS: Record<TabsVariant, TabsLook> = {
  /*
   * A block-level frame, so it spans what holds it and its hairline runs
   * the full width. The hairline is an inset shadow, under the row, so
   * the mark paints over it. The mark is a soft muted tint behind the
   * selected tab, standing on the underline, its `after:`: the tint says
   * which tab at a glance, the underline ties it to the content below.
   * Both are square, so they read as one block, the selection. A tab is 44px tall under a thumb and 36px under
   * a mouse.
   */
  line: {
    frame: 'flex shadow-[inset_0_-1px_0_var(--border)]',
    list: LIST,
    indicator: cn(
      INDICATOR,
      'inset-y-0 bg-muted',
      'after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-foreground',
    ),
    tab: cn(TAB, 'h-control rounded-md px-4 pointer-fine:px-3'),
    selected: cn(SELECTED, 'text-foreground'),
  },
  /*
   * The default: as wide as its tabs, in a round muted track. A tab is 40px tall under a
   * thumb, with an invisible band that makes the target 44px, and 32px
   * under a mouse, where the band goes. The band reaches 2px above and
   * below the tab, so the row holds 2px of room each way for it, inside
   * the track's 4px, or the row would clip it and scroll up and down.
   */
  pill: {
    frame: 'inline-flex max-w-full rounded-full bg-muted px-1 py-0.5',
    list: cn(LIST, 'gap-1 py-0.5'),
    indicator: cn(
      INDICATOR,
      'inset-y-0.5 rounded-full bg-background shadow-sm',
    ),
    tab: cn(
      TAB,
      'h-control-sm rounded-full px-4 [--tab-clip-round:9999px] pointer-fine:px-3',
      'after:absolute after:inset-x-0 after:-inset-y-0.5 pointer-fine:after:hidden',
    ),
    selected: cn(SELECTED, 'text-foreground'),
  },
  /*
   * No track: the tabs sit on the page, and the selected one is lit by a
   * pill of the primary color, its label in the primary's own text color.
   * Sized as `pill`, with the same room in the row for the band.
   */
  highlight: {
    frame: 'inline-flex max-w-full',
    list: cn(LIST, 'gap-1 py-0.5'),
    indicator: cn(INDICATOR, 'inset-y-0.5 rounded-full bg-primary'),
    tab: cn(
      TAB,
      'h-control-sm rounded-full px-4 [--tab-clip-round:9999px] pointer-fine:px-3',
      'after:absolute after:inset-x-0 after:-inset-y-0.5 pointer-fine:after:hidden',
    ),
    selected: cn(SELECTED, 'text-primary-foreground'),
  },
};

/**
 * What keeps the row of tabs at the top of whatever scrolls around it,
 * the content going under it. Only a list that is right inside its `Tabs`
 * has this box; one the app placed in a row of its own is the app's to
 * hold, and the box is then nothing at all (`contents`).
 *
 * The row stands on the color of the surface it is on, as wide as that
 * surface and a little past its foot, where the content fades out. At
 * rest it can't be told from the surface. A surface that isn't the page
 * says what it is: `--surface`, its color; `--surface-gutter`, the room
 * at its sides; `--surface-top`, how far down the row is held; and
 * `--surface-pad`, the room over it there.
 */
export const TOP_CLASS = cn(
  'sticky top-(--surface-top,0px) z-sticky flex flex-none flex-col',
  'before:absolute before:-inset-x-(--surface-gutter,0px) before:-top-(--surface-pad,0px) before:bottom-0 before:bg-(--surface,var(--background))',
  'after:pointer-events-none after:absolute after:-inset-x-(--surface-gutter,0px) after:top-full after:h-3 after:bg-linear-to-b after:from-(--surface,var(--background)) after:to-transparent',
  '[:not([data-tabs])>&]:contents [:not([data-tabs])>&]:before:hidden [:not([data-tabs])>&]:after:hidden',
);

/**
 * The window the panels swipe in: a row of them, one wide each, that
 * scrolls sideways and snaps to a panel. A trackpad or a wheel scrolls
 * it as the browser does, and `snap-always` on each panel stops a hard
 * flick from skipping past the next tab. A finger moves it through the
 * motion, so it lands as fast as a press: `touch-action` leaves the
 * browser only up and down and a pinch, there and on each panel.
 * `overscroll-x-none`
 * stops the panels at the first and the last, with no rubber band past
 * them, as the mark stops at the first and the last tab, and keeps a
 * swipe there from going back a page in the browser.
 * `contain:inline-size` takes its width from where it sits, never from
 * the panels side by side, which would stretch a grid or a row around it.
 */
export const PANELS_CLASS =
  '[contain:inline-size] flex items-start overflow-x-auto overflow-y-hidden overscroll-x-none snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [touch-action:pan-y_pinch-zoom]';

/**
 * Tabs that fill the box they are in, a column: the row of tabs stays put
 * and what is left is the panels', each scrolling on its own.
 */
export const FILL_CLASS = 'group/tabs min-h-0 flex-1';

/**
 * The panels of such Tabs, as tall as what is left. Once the panel in view
 * has scrolled under the row of tabs, a hairline parts them, unless the
 * row is a `line`, which has its own.
 */
export const FILL_PANELS_CLASS =
  'min-h-0 flex-1 items-stretch border-t-(length:--hairline) border-transparent transition-[border-color] duration-150 data-under:border-border group-has-data-[variant=line]/tabs:border-transparent';

/** A panel of such Tabs: it scrolls, and never hands a scroll on. */
export const FILL_PANEL_CLASS =
  'min-h-0 overflow-y-auto overscroll-y-contain [-webkit-overflow-scrolling:touch]';

// What a panel is, swiping or not: the outline drawn inside it, as the
// window it swipes in would cut off one drawn outside.
const PANEL =
  'outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring';

/** A panel on its own, shown only while its tab is selected. */
export const PANEL_CLASS = PANEL;

/** A panel in the swiping window: always drawn, one window wide. */
export const SWIPE_PANEL_CLASS = cn(
  PANEL,
  'w-full shrink-0 snap-start snap-always [touch-action:pan-y_pinch-zoom]',
);
