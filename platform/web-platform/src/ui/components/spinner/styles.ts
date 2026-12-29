import { cn } from '../../foundations/index.ts';

/** A size: its classes, what it is for, and where it is used. */
export type SpinnerStyle = {
  readonly name: string;
  readonly title: string;
  readonly className: string;
  readonly what: string;
  readonly uses: ReadonlyArray<string>;
};

const BASE = 'relative inline-block shrink-0 motion-reduce:animate-pulse';

const DOT =
  'absolute top-[23.83%] left-[23.83%] size-[52.34%] rounded-full bg-current motion-reduce:animate-none';

export const BACK_CLASS = `${DOT} [transform:translateX(29.85%)] animate-pair-back opacity-45`;

export const FRONT_CLASS = `${DOT} [transform:translateX(-29.85%)] animate-pair-front`;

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

export const spinnerClass = (size: SpinnerSize, className?: string): string =>
  cn(
    BASE,
    SPINNER_SIZES.find((style) => style.name === size)?.className,
    className,
  );
