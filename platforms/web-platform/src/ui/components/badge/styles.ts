import { cn } from '../../foundations/index.ts';

/*
 * Every class Badge draws with: a short word in a pill, in `caption`. It
 * is read, never pressed, so it is never sized for a thumb, and it has no
 * hover. Each variant is a surface and its own text, like every surface
 * in the tokens.
 */

/** A variant: its classes, what it is for, and where it is used. */
export type BadgeStyle = {
  readonly name: string;
  readonly title: string;
  readonly className: string;
  readonly what: string;
  readonly uses: ReadonlyArray<string>;
};

const BASE =
  'inline-flex h-6 w-fit shrink-0 items-center justify-center gap-1 rounded-full border border-transparent px-2 text-caption whitespace-nowrap [&_svg]:pointer-events-none [&_svg]:size-3 [&_svg]:shrink-0';

export const BADGE_VARIANTS = [
  {
    name: 'secondary',
    title: 'Secondary',
    className: 'bg-secondary text-secondary-foreground',
    what: 'A quiet label beside what it describes. The default.',
    uses: ['Draft', 'Beta', 'A count', 'A plan'],
  },
  {
    name: 'outline',
    title: 'Outline',
    className: 'border-border text-muted-foreground',
    what: 'The lightest label, in a line of text or beside a name.',
    uses: ['Alpha', 'A version', 'A tag'],
  },
  {
    name: 'primary',
    title: 'Primary',
    className: 'bg-primary text-primary-foreground',
    what: 'The one label on a screen that should be seen first.',
    uses: ['New', 'Live'],
  },
  {
    name: 'destructive',
    title: 'Destructive',
    className: 'bg-destructive/10 text-destructive',
    what: 'Something wrong, or ended, that needs looking at.',
    uses: ['Failed', 'Expired', 'Offline'],
  },
] as const satisfies ReadonlyArray<BadgeStyle>;

export type BadgeVariant = (typeof BADGE_VARIANTS)[number]['name'];

/** A badge's classes: the pill, its variant, then the app's own. */
export const badgeClass = (variant: BadgeVariant, className?: string): string =>
  cn(
    BASE,
    BADGE_VARIANTS.find((style) => style.name === variant)?.className,
    className,
  );
