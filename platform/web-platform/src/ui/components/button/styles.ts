import { cn } from '../../foundations/index.ts';

/** A variant or a size: its classes, what it is for, and where it is used. */
export type ButtonStyle = {
  readonly name: string;
  readonly title: string;
  readonly className: string;
  readonly what: string;
  readonly uses: ReadonlyArray<string>;
};

const LAYOUT =
  'group/button relative inline-flex shrink-0 items-center justify-center rounded-control pointer-coarse:rounded-full text-label whitespace-nowrap select-none';

const MOTION =
  'transition-[color,background-color,scale] duration-150 ease-out';

const PRESS = 'motion-safe:not-data-disabled:not-data-pending:active:scale-97';

const FOCUS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

const STATE =
  'data-disabled:cursor-not-allowed data-disabled:opacity-50 data-pending:cursor-progress';

const NO_TAP_DELAY_OR_FLASH =
  'touch-manipulation [-webkit-tap-highlight-color:transparent]';

const ICONS = '[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0';

const BASE = cn(
  LAYOUT,
  MOTION,
  PRESS,
  FOCUS,
  STATE,
  NO_TAP_DELAY_OR_FLASH,
  ICONS,
);

export const CONTENT_CLASS =
  'min-w-0 inline-flex items-center gap-2 group-data-pending/button:opacity-0 pointer-fine:gap-1.5';

export const SPINNER_CLASS =
  'absolute inset-0 m-auto hidden group-data-pending/button:block';

const TOUCH_BAND =
  'after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2 pointer-fine:after:hidden';

export const BUTTON_VARIANTS = [
  {
    name: 'primary',
    title: 'Primary',
    className:
      'bg-primary text-primary-foreground not-data-disabled:not-data-pending:hover:bg-primary/90 data-disabled:bg-muted data-disabled:text-muted-foreground data-disabled:opacity-100',
    what: 'The one action a screen exists for, in the one color it has. At most one on a screen, counting a dialog as its own. Disabled, it is a quiet muted fill, never a faded slab heavier than what can run.',
    uses: ['Save', 'Create', 'Send', 'Continue'],
  },
  {
    name: 'secondary',
    title: 'Secondary',
    className:
      'bg-secondary text-secondary-foreground not-data-disabled:not-data-pending:hover:bg-secondary/80',
    what: 'An action beside the primary one, or every action where none leads.',
    uses: ['Cancel', 'Back', 'Export', 'Filters'],
  },
  {
    name: 'surface',
    title: 'Surface',
    className:
      'bg-background text-foreground not-data-disabled:not-data-pending:hover:bg-background/70',
    what: 'Secondary on a muted surface, such as a grey sheet or a pill track, where secondary’s own fill vanishes: drawn in the page’s color.',
    uses: ['Actions on a muted card', 'Actions in a grey frame'],
  },
  {
    name: 'ghost',
    title: 'Ghost',
    className:
      'not-data-disabled:not-data-pending:hover:bg-accent not-data-disabled:not-data-pending:hover:text-accent-foreground not-data-disabled:not-data-pending:active:bg-accent not-data-disabled:not-data-pending:active:text-accent-foreground',
    what: 'An action that stays out of sight until it is wanted, where many sit together.',
    uses: ['Toolbars', 'Row actions', 'Close', 'Headers'],
  },
  {
    name: 'quiet',
    title: 'Quiet',
    className:
      'text-muted-foreground not-data-disabled:not-data-pending:hover:bg-foreground/5 not-data-disabled:not-data-pending:hover:text-foreground not-data-disabled:not-data-pending:active:bg-foreground/5 not-data-disabled:not-data-pending:active:text-foreground aria-expanded:text-foreground',
    what: 'A small action that sits under or beside content and should not compete with it: muted until the pointer is on it, then the text color on a faint wash.',
    uses: ['Copy', 'Retry', 'Like', 'Actions under a message'],
  },
  {
    name: 'destructive',
    title: 'Destructive',
    className:
      'bg-destructive/10 text-destructive not-data-disabled:not-data-pending:hover:bg-destructive/20 focus-visible:outline-destructive',
    what: 'An action that deletes, or can’t be undone. It asks before it acts.',
    uses: ['Delete', 'Remove', 'Revoke', 'Sign out everywhere'],
  },
] as const satisfies ReadonlyArray<ButtonStyle>;

export const BUTTON_SIZES = [
  {
    name: 'default',
    title: 'Default',
    className: 'h-control px-5 pointer-fine:px-2.5',
    what: 'A button with a label: 44px tall under a thumb, 36px under a mouse.',
    uses: ['Forms', 'Dialogs', 'Page actions'],
  },
  {
    name: 'sm',
    title: 'Small',
    className: cn('h-control-sm px-4 pointer-fine:px-2.5', TOUCH_BAND),
    what: 'A button with a label where several sit close: 40px under a thumb, with a band that makes the target 44px, and 32px under a mouse.',
    uses: ['Toolbars', 'Cards', 'Row actions with a label'],
  },
  {
    name: 'xs',
    title: 'Extra small',
    className: cn(
      'h-control-xs px-2.5 text-caption font-medium pointer-fine:px-2 [&_svg]:size-3.5',
      TOUCH_BAND,
    ),
    what: 'The smallest button, inline beside text: 28px everywhere, with a band that makes the target 44px tall on touch.',
    uses: ['Inline actions', 'Show more', 'A tag’s action'],
  },
  {
    name: 'icon',
    title: 'Icon',
    className: 'size-control',
    what: 'A square button holding only an icon: 44px under a thumb, 36px under a mouse. It needs an `aria-label`.',
    uses: ['Close', 'More', 'Toolbars'],
  },
  {
    name: 'icon-sm',
    title: 'Small icon',
    className: cn('size-control-sm', TOUCH_BAND),
    what: 'A smaller square for an icon alone where several sit in a row: 40px under a thumb, with a band that makes the target 44px, and 32px under a mouse. It needs an `aria-label`.',
    uses: ['Actions under a message', 'Row actions', 'Dense toolbars'],
  },
  {
    name: 'icon-xs',
    title: 'Extra small icon',
    className: cn('size-control-xs [&_svg]:size-3.5', TOUCH_BAND),
    what: 'The smallest square for an icon alone, inline beside text or in a dense desktop tool: 28px everywhere, with a band that makes the target 44px tall on touch. It needs an `aria-label`.',
    uses: ['A row’s inline action', 'A panel’s close', 'Dense toolbars'],
  },
  {
    name: 'title',
    title: 'Title',
    className:
      'h-11 max-w-full px-2 [&>span:first-child]:max-w-full [&>span:first-child]:min-w-0 [&>span:first-child]:flex-col [&>span:first-child]:gap-0',
    what: 'A title that opens something, in a bar: a `ButtonTitle` inside, its name in `text-bar` over a subtitle. 44px at every pointer, as the bar’s back button is.',
    uses: ['A picker in a screen’s bar', 'Switch instance', 'Switch account'],
  },
] as const satisfies ReadonlyArray<ButtonStyle>;

export type ButtonVariant = (typeof BUTTON_VARIANTS)[number]['name'];
export type ButtonSize = (typeof BUTTON_SIZES)[number]['name'];

/** Which edge of a ghost or quiet button sits on the content's edge. */
export type ButtonFlush = 'start' | 'end';

/**
 * Pulls a button out by its own padding, so its label sits on the content's edge.
 *
 * Each size gives back exactly what it pads, under a thumb and under a
 * mouse. Its wash still shows around it on hover.
 */
export const BUTTON_FLUSH: Record<ButtonSize, Record<ButtonFlush, string>> = {
  default: {
    start: '-ms-5 pointer-fine:-ms-2.5',
    end: '-me-5 pointer-fine:-me-2.5',
  },
  sm: {
    start: '-ms-4 pointer-fine:-ms-2.5',
    end: '-me-4 pointer-fine:-me-2.5',
  },
  xs: {
    start: '-ms-2.5 pointer-fine:-ms-2',
    end: '-me-2.5 pointer-fine:-me-2',
  },
  icon: {
    start: '-ms-3.5 pointer-fine:-ms-2.5',
    end: '-me-3.5 pointer-fine:-me-2.5',
  },
  'icon-sm': {
    start: '-ms-3 pointer-fine:-ms-2',
    end: '-me-3 pointer-fine:-me-2',
  },
  'icon-xs': { start: '-ms-1.75', end: '-me-1.75' },
  title: { start: '-ms-2', end: '-me-2' },
};

const classOf = (list: ReadonlyArray<ButtonStyle>, name: string): string =>
  list.find((style) => style.name === name)?.className ?? '';

export const buttonClass = (
  variant: ButtonVariant,
  size: ButtonSize,
  className?: string,
  flush?: ButtonFlush,
): string =>
  cn(
    BASE,
    classOf(BUTTON_VARIANTS, variant),
    classOf(BUTTON_SIZES, size),
    flush && BUTTON_FLUSH[size][flush],
    className,
  );

export const TITLE_LINE_CLASS =
  'flex max-w-full min-w-0 items-center gap-1 text-bar';

export const TITLE_TEXT_CLASS = 'min-w-0 truncate';

export const SUBTITLE_CLASS =
  'max-w-full truncate text-[12px] leading-4 font-normal text-muted-foreground';
