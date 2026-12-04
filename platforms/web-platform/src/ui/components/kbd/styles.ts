/*
 * Every class Kbd draws with: a small key cap in the color of the text
 * around it, its edge and its label a little fainter, so the same key
 * reads on the page, on a card and inside a primary button without a
 * color of its own. It is never pressed, so it is never sized for a
 * thumb.
 */

/** A key cap: 20px tall and at least as wide, in `caption`. */
export const KBD_CLASS =
  'inline-flex h-5 min-w-5 shrink-0 items-center justify-center gap-1 rounded-sm border border-current/20 px-1 font-sans text-caption text-current/70 select-none [&_svg]:pointer-events-none [&_svg]:size-3 [&_svg]:shrink-0';
