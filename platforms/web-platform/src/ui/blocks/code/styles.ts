/*
 * Every class Code draws with, beside the box it shares with Diff
 * (`highlight/styles.ts`).
 */

/** The source: its words inset from the box's edges, a line per line. */
export const PRE_CLASS =
  'w-max min-w-full py-3 ps-[1.125rem] pe-6 font-mono text-[13px] leading-[1.375rem] whitespace-pre';

/**
 * Where the copy button sits: the top end, outside what scrolls, so it
 * stays put as a long line moves. On the box's fill, so code scrolled
 * under it doesn't show through. Shown on pointing at the box, or focus;
 * always on a touch screen, which can't point.
 */
export const COPY_CLASS =
  'absolute top-1 end-1 rounded-lg bg-muted opacity-0 transition-[opacity] duration-150 ease-out group-hover/code:opacity-100 group-focus-within/code:opacity-100 motion-reduce:transition-none [@media(hover:none)]:opacity-100';
