import { MONOREPO } from '../../../../content/index.ts';

export const SOURCE = `${MONOREPO}/tree/main/foundation/web/dune`;

export const COLUMN = 'mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8';

export const FOCUS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--dn-focus)';

export const BUTTON = {
  solid: `inline-flex h-11 items-center gap-2 rounded-xl bg-(--dn-accent) px-4 text-sm font-semibold text-(--dn-accent-ink) transition-[background-color,transform] duration-150 hover:bg-(--dn-accent-hover) active:scale-[0.97] ${FOCUS}`,
  ghost: `inline-flex h-11 items-center gap-2 rounded-xl border border-(--dn-line) px-4 text-sm font-medium text-(--dn-text) transition-[background-color,transform] duration-150 hover:bg-(--dn-raised) active:scale-[0.97] ${FOCUS}`,
};

export const EYEBROW =
  'font-mono text-xs tracking-wide text-(--dn-accent-text)';
