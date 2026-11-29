import { cn } from '../../foundations/index.ts';

/*
 * Every class Button draws with, grouped by what each does. Touch is the
 * default, sized for a thumb; `pointer-fine:` makes it denser under a
 * mouse or a trackpad, and changes the moment a device switches. Hover
 * needs nothing of its own: Tailwind's `hover:` applies only where
 * something can hover, so a phone never shows it. Every class is written
 * out whole, because Tailwind makes only the classes it can read here.
 * Hover and press are off while the button is disabled or pending, and
 * the pending look reads the button's own state through `group/button`,
 * never a pending element around it.
 */

/** A variant or a size: its classes, what it is for, and where it is used. */
export type ButtonStyle = {
  readonly name: string;
  readonly title: string;
  readonly className: string;
  readonly what: string;
  readonly uses: ReadonlyArray<string>;
};

const LAYOUT =
  'group/button relative inline-flex shrink-0 items-center justify-center rounded-lg text-label whitespace-nowrap select-none';

// Color and press share one transition, as hover and press often meet.
const MOTION =
  'transition-[color,background-color,scale] duration-150 ease-out';

const PRESS = 'motion-safe:not-data-disabled:not-data-pending:active:scale-97';

const FOCUS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

const STATE =
  'data-disabled:cursor-not-allowed data-disabled:opacity-50 data-pending:cursor-progress';

// No double-tap zoom wait, and no gray flash on tap: the press scale is
// the feedback.
const TOUCH = 'touch-manipulation [-webkit-tap-highlight-color:transparent]';

const ICONS = '[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0';

const BASE = cn(LAYOUT, MOTION, PRESS, FOCUS, STATE, TOUCH, ICONS);

/**
 * What the button holds, faded out while it is pending. Faded, not
 * hidden, so the button keeps its width and its name for screen readers.
 */
export const CONTENT_CLASS =
  'inline-flex items-center gap-2 group-data-pending/button:opacity-0';

/** The spinner over the faded content while pending. */
export const SPINNER_CLASS =
  'absolute inset-0 m-auto hidden size-4 animate-spin rounded-full border-2 border-current border-e-transparent group-data-pending/button:block motion-reduce:animate-pulse';

export const BUTTON_VARIANTS = [
  {
    name: 'primary',
    title: 'Primary',
    className:
      'bg-primary text-primary-foreground not-data-disabled:not-data-pending:hover:bg-primary/90',
    what: 'The one action a region exists for. At most one in a region.',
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
    name: 'ghost',
    title: 'Ghost',
    className:
      'not-data-disabled:not-data-pending:hover:bg-accent not-data-disabled:not-data-pending:hover:text-accent-foreground not-data-disabled:not-data-pending:active:bg-accent not-data-disabled:not-data-pending:active:text-accent-foreground',
    what: 'An action that stays out of sight until it is wanted, where many sit together.',
    uses: ['Toolbars', 'Row actions', 'Close', 'Headers'],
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
    className: 'h-11 px-5 pointer-fine:h-9 pointer-fine:px-4',
    what: 'A button with a label: 44px tall under a thumb, 36px under a mouse.',
    uses: ['Forms', 'Dialogs', 'Page actions'],
  },
  {
    name: 'icon',
    title: 'Icon',
    className: 'size-11 pointer-fine:size-9',
    what: 'A square button holding only an icon. It needs an `aria-label`.',
    uses: ['Close', 'More', 'Toolbars'],
  },
] as const satisfies ReadonlyArray<ButtonStyle>;

export type ButtonVariant = (typeof BUTTON_VARIANTS)[number]['name'];
export type ButtonSize = (typeof BUTTON_SIZES)[number]['name'];

const classOf = (list: ReadonlyArray<ButtonStyle>, name: string): string =>
  list.find((style) => style.name === name)?.className ?? '';

/** A button's classes: the base, its variant and size, then the app's own. */
export const buttonClass = (
  variant: ButtonVariant,
  size: ButtonSize,
  className?: string,
): string =>
  cn(
    BASE,
    classOf(BUTTON_VARIANTS, variant),
    classOf(BUTTON_SIZES, size),
    className,
  );
