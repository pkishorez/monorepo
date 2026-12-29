import { cn } from '../../foundations/index.ts';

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
    what: 'A quiet label beside what it describes. The default. With a StatusDot in it, how a thing is.',
    uses: ['New', 'Draft', 'Beta', 'A count'],
  },
  {
    name: 'outline',
    title: 'Outline',
    className: 'border-border text-muted-foreground',
    what: 'The lightest label, in a line of text or beside a name.',
    uses: ['Alpha', 'A version', 'A tag'],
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

export const badgeClass = (variant: BadgeVariant, className?: string): string =>
  cn(
    BASE,
    BADGE_VARIANTS.find((style) => style.name === variant)?.className,
    className,
  );
