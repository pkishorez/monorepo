import { tags } from '@lezer/highlight';
import type { Tag } from '@lezer/highlight';
import { cn } from '../../../foundations/index.ts';

/*
 * How code looks, for Code and Diff alike: the box it sits in, and the
 * color of each kind of word in it. Source is set in the mono at 13px on
 * a 22px line, in a quiet filled box; a long line scrolls sideways
 * inside the box, never wraps.
 *
 * Its colors are GitHub's, as code on the web most often reads, one pair
 * for each kind of word: the light theme's and the dark one's, picked by
 * the color scheme the theme sets (`light-dark()`), never by `dark:`.
 * The palette is set once, on the box, as variables its words read.
 */

/** The colors code is drawn in, for a light theme and a dark one. */
const PALETTE = cn(
  '[--code-comment:#6a737d]',
  '[--code-keyword:light-dark(#d73a49,#f97583)]',
  '[--code-string:light-dark(#032f62,#9ecbff)]',
  '[--code-constant:light-dark(#005cc5,#79b8ff)]',
  '[--code-entity:light-dark(#6f42c1,#b392f0)]',
  '[--code-variable:light-dark(#e36209,#ffab70)]',
  '[--code-tag:light-dark(#22863a,#85e89d)]',
  '[--code-invalid:light-dark(#b31d28,#fdaeb7)]',
  '[--code-added:light-dark(#e6ffec,rgb(46_160_67/0.15))]',
  '[--code-removed:light-dark(#ffebe9,rgb(248_81_73/0.15))]',
);

/**
 * The box: a hairline, a faint fill, and the mono, flush with the text's
 * edge; what scrolls sideways is inside it.
 */
export const BOX_CLASS = cn(
  'group/code relative min-w-0 rounded-lg border border-border/70 bg-muted/40 text-foreground',
  PALETTE,
);

/** What scrolls sideways, with a thin bar under a mouse. */
export const SCROLL_CLASS = cn(
  'overflow-x-auto overscroll-x-contain',
  'pointer-fine:[&::-webkit-scrollbar]:h-2 pointer-fine:[&::-webkit-scrollbar-track]:bg-transparent pointer-fine:[&::-webkit-scrollbar-thumb]:rounded-full pointer-fine:[&::-webkit-scrollbar-thumb]:border-2 pointer-fine:[&::-webkit-scrollbar-thumb]:border-transparent pointer-fine:[&::-webkit-scrollbar-thumb]:bg-foreground/20 pointer-fine:[&::-webkit-scrollbar-thumb:hover]:bg-foreground/30',
);

/*
 * The class each kind of word is drawn with, by its Lezer tag: GitHub's
 * choices. A word with no tag here is drawn in the text's own color.
 */
export const TOKEN_CLASSES: ReadonlyArray<{
  readonly tag: Tag | ReadonlyArray<Tag>;
  readonly class: string;
}> = [
  {
    tag: [tags.comment, tags.meta, tags.processingInstruction],
    class: 'text-(--code-comment)',
  },
  {
    tag: [tags.keyword, tags.operator, tags.modifier, tags.self],
    class: 'text-(--code-keyword)',
  },
  {
    tag: [tags.string, tags.special(tags.string), tags.regexp, tags.character],
    class: 'text-(--code-string)',
  },
  {
    tag: [
      tags.number,
      tags.bool,
      tags.null,
      tags.atom,
      tags.unit,
      tags.constant(tags.name),
      tags.standard(tags.name),
      tags.propertyName,
      tags.escape,
      tags.url,
    ],
    class: 'text-(--code-constant)',
  },
  {
    tag: [
      tags.function(tags.variableName),
      tags.function(tags.propertyName),
      tags.typeName,
      tags.className,
      tags.namespace,
      tags.attributeName,
      tags.macroName,
      tags.labelName,
    ],
    class: 'text-(--code-entity)',
  },
  {
    tag: [tags.special(tags.variableName), tags.local(tags.variableName)],
    class: 'text-(--code-variable)',
  },
  { tag: [tags.tagName, tags.inserted], class: 'text-(--code-tag)' },
  { tag: [tags.invalid, tags.deleted], class: 'text-(--code-invalid)' },
  { tag: tags.heading, class: 'font-semibold text-(--code-constant)' },
  { tag: tags.strong, class: 'font-semibold' },
  { tag: tags.emphasis, class: 'italic' },
  { tag: tags.link, class: 'underline' },
  { tag: tags.strikethrough, class: 'line-through' },
];
