import { cn } from '../../foundations/index.ts';

/*
 * Every class Markdown draws with: calm prose, set for reading. Drawn
 * with Tailwind's typography plugin (`prose`), its colors and spacing
 * set here.
 */

/*
 * Its colors are the theme's, read from the tokens themselves, so a part
 * of a page marked with another theme draws its Markdown in that one:
 * prose words a step below the ink, so what
 * is bold, a heading or a link stands a step above them, and what only
 * marks, as a list's numbers and rules, is muted.
 */
const PALETTE = cn(
  '[--tw-prose-body:color-mix(in_oklab,var(--foreground)_86%,transparent)]',
  '[--tw-prose-headings:var(--foreground)]',
  '[--tw-prose-lead:var(--muted-foreground)]',
  '[--tw-prose-links:var(--foreground)]',
  '[--tw-prose-bold:var(--foreground)]',
  '[--tw-prose-counters:var(--muted-foreground)]',
  '[--tw-prose-bullets:var(--muted-foreground)]',
  '[--tw-prose-hr:var(--border)]',
  '[--tw-prose-quotes:var(--tw-prose-body)]',
  '[--tw-prose-quote-borders:var(--border)]',
  '[--tw-prose-captions:var(--muted-foreground)]',
  '[--tw-prose-kbd:var(--foreground)]',
  '[--tw-prose-code:var(--foreground)]',
  '[--tw-prose-pre-code:var(--foreground)]',
  '[--tw-prose-pre-bg:var(--muted)]',
  '[--tw-prose-th-borders:var(--border)]',
  '[--tw-prose-td-borders:var(--border)]',
);

/** The whole of it. */
export const ROOT_CLASS = cn(
  'prose max-w-none',
  PALETTE,
  // A reading measure: 16px on a 27px line; paragraphs further apart
  // than lines, so each reads as one; a list's items nearer than
  // paragraphs, a list inside one a little apart from it.
  'text-[1rem] leading-[1.7] text-pretty',
  'prose-p:my-[1.25em] prose-ul:my-[1.25em] prose-ol:my-[1.25em] prose-li:my-[0.625em] [&_li:first-child]:mt-0 [&_li:last-child]:mb-0 [&_li>:is(ul,ol)]:mt-[0.625em] [&_li>:is(ul,ol)]:mb-0',
  // Headings, and a paragraph of bold words alone, which is how a model
  // writes one: a step or two up in size, not in weight, and three times
  // as far from what they end as from what they lead.
  'prose-headings:font-normal prose-headings:text-balance prose-headings:tracking-[-0.01em] prose-headings:leading-[1.3] prose-headings:mt-[1.8em] prose-headings:mb-[0.6em]',
  'prose-h1:text-[1.375em] prose-h2:text-[1.25em] prose-h3:text-[1.1875em] prose-h4:text-[1em] prose-h4:font-semibold',
  '[&_[data-label]]:mt-[1.8em] [&_[data-label]]:mb-[0.6em] [&_[data-label]]:text-[1.1875em] [&_[data-label]]:leading-[1.3] [&_[data-label]]:tracking-[-0.01em] [&_[data-label]]:text-balance [&_[data-label]]:text-(--tw-prose-headings) [&_[data-label]_strong]:font-normal [&_[data-label]+*]:mt-0',
  // A list hangs its markers in a gutter of its own, muted: a hollow
  // ring, or a number of one width; its words, wrapped or not, line up
  // past it.
  'prose-ol:ps-[2.75em] prose-ul:ps-[2.75em] prose-li:ps-0 marker:tabular-nums',
  'prose-ul:list-none [&_ul>li]:relative [&_ul>li]:before:absolute [&_ul>li]:before:start-[-2.25em] [&_ul>li]:before:top-[0.6625em] [&_ul>li]:before:size-[0.375em] [&_ul>li]:before:rounded-full [&_ul>li]:before:border-[1.5px] [&_ul>li]:before:border-(--tw-prose-bullets) [&_ul>li]:before:content-[""] [&_ul>li.task-list-item]:before:content-none',
  'prose-blockquote:my-[1em] prose-blockquote:border-s-2 prose-blockquote:ps-[1em] prose-blockquote:font-normal prose-blockquote:not-italic prose-hr:my-[1.75em]',
  // Code in a line: the mono a step smaller, on a quiet chip, with no
  // backticks drawn around it.
  'prose-code:rounded-[0.3em] prose-code:bg-muted prose-code:px-[0.3em] prose-code:py-[0.1em] prose-code:text-[0.875em] prose-code:font-normal prose-code:before:content-none prose-code:after:content-none',
  // Nothing reaches out past the first or last thing drawn.
  '[&>:first-child]:mt-0 [&>:last-child]:mb-0',
);

/** Wrapped, a block's first and last margins would reach out of it. */
export const WRAPPED_CLASS =
  '[&>:first-child>:first-child]:mt-0 [&>:last-child>:last-child]:mb-0';

/** A link: the ink's color, underlined faintly until pointed at. */
export const LINK_CLASS =
  'rounded-[2px] font-semibold text-(--tw-prose-links) underline decoration-current/45 decoration-1 underline-offset-[0.16em] transition-[text-decoration-color] duration-150 ease-out hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none';

/** A fenced block of code, as far from the words around it as a paragraph. */
export const CODE_CLASS = 'not-prose my-[1.25em]';

/** A paragraph of pictures or videos, as far from the words around it as a paragraph is. */
export const MEDIA_CLASS = 'my-[1.25em] flex flex-wrap gap-2';

/** A picture, opened in the gallery when pressed. */
export const IMAGE_CLASS = 'my-0 max-h-[28rem] rounded-lg';

/** A video, played where it is. */
export const VIDEO_CLASS = 'my-0 max-h-[28rem] max-w-full rounded-lg bg-muted';

/** What holds a table, which scrolls sideways when it is wider than the text. */
export const TABLE_SCROLL_CLASS = cn(
  'not-prose my-[1.25em] overflow-x-auto',
  'pointer-fine:[&::-webkit-scrollbar]:h-2 pointer-fine:[&::-webkit-scrollbar]:w-2 pointer-fine:[&::-webkit-scrollbar-track]:bg-transparent pointer-fine:[&::-webkit-scrollbar-thumb]:rounded-full pointer-fine:[&::-webkit-scrollbar-thumb]:border-2 pointer-fine:[&::-webkit-scrollbar-thumb]:border-transparent pointer-fine:[&::-webkit-scrollbar-thumb]:bg-foreground/20 pointer-fine:[&::-webkit-scrollbar-thumb:hover]:bg-foreground/30 pointer-fine:[&::-webkit-scrollbar-corner]:bg-transparent',
);

export const TABLE_CLASS =
  'w-full border-collapse text-[0.875em] leading-[1.5] wrap-normal text-(--tw-prose-body) tabular-nums';

export const TH_CLASS =
  'border-b border-border px-3 py-2 text-start font-medium whitespace-nowrap text-(--tw-prose-headings) first:ps-0';

export const TD_CLASS =
  'border-b border-border/60 px-3 py-2 align-top first:ps-0 [tr:last-child>&]:border-b-0';
