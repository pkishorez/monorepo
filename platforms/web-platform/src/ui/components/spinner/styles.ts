import { cn } from '../../foundations/index.ts';

/*
 * Every class Spinner draws with: a ring in the text's color with one
 * side left out, turning at a constant speed. Constant motion is linear,
 * which `animate-spin` already is. Under reduced motion it stops turning
 * and pulses instead, so it still shows work under way. Button draws the
 * same ring while it is pending.
 */

/** A size: its classes, what it is for, and where it is used. */
export type SpinnerStyle = {
  readonly name: string;
  readonly title: string;
  readonly className: string;
  readonly what: string;
  readonly uses: ReadonlyArray<string>;
};

const BASE =
  'inline-block shrink-0 animate-spin rounded-full border-2 border-current border-e-transparent motion-reduce:animate-pulse';

export const SPINNER_SIZES = [
  {
    name: 'default',
    title: 'Default',
    className: 'size-4',
    what: '16px, the size of an icon: beside a line of text or inside a control.',
    uses: ['Buttons', 'Toasts', 'Beside a label'],
  },
  {
    name: 'large',
    title: 'Large',
    className: 'size-6',
    what: '24px, alone in a region while what fills it is on its way.',
    uses: ['A panel loading', 'A list loading more'],
  },
] as const satisfies ReadonlyArray<SpinnerStyle>;

export type SpinnerSize = (typeof SPINNER_SIZES)[number]['name'];

/** A spinner's classes: the ring, its size, then the app's own. */
export const spinnerClass = (size: SpinnerSize, className?: string): string =>
  cn(
    BASE,
    SPINNER_SIZES.find((style) => style.name === size)?.className,
    className,
  );
