import { cn } from '../../foundations/index.ts';

/** A size: its classes, what it is for, and where it is used. */
export type AvatarStyle = {
  readonly name: string;
  readonly title: string;
  readonly className: string;
  readonly what: string;
  readonly uses: ReadonlyArray<string>;
};

const BASE =
  'relative inline-grid shrink-0 place-items-center overflow-hidden rounded-full bg-muted font-medium text-muted-foreground select-none';

export const AVATAR_SIZES = [
  {
    name: 'default',
    title: 'Default',
    className: 'size-8 text-label',
    what: 'A person beside their name, or behind a button.',
    uses: ['An account menu', 'A row of people'],
  },
  {
    name: 'lg',
    title: 'Large',
    className: 'size-10 text-body',
    what: 'A person a whole row is about.',
    uses: ['An account list', 'A profile row'],
  },
] as const satisfies ReadonlyArray<AvatarStyle>;

export type AvatarSize = (typeof AVATAR_SIZES)[number]['name'];

export const avatarClass = (size: AvatarSize, className?: string): string =>
  cn(
    BASE,
    AVATAR_SIZES.find((style) => style.name === size)?.className,
    className,
  );

export const IMAGE_CLASS = 'absolute inset-0 size-full object-cover';
