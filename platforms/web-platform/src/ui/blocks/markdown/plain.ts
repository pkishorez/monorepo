/*
 * Markdown read as plain words, for a line that previews it, such as a
 * row in a list: what marks it (heading signs, list markers, quote
 * bars, the stars around bold, a link's address) is left out and the
 * words kept, a line of Markdown to a line of text. It reads the
 * Markdown MarkdownEditor writes; anything rarer passes through as it is.
 */

/** A line that only draws: a fence around code, or a rule. */
const BARE = /^ {0,3}(`{3,}|~{3,}|([-*_] *){3,}$)/;

/** What opens a line: quote bars, then a heading's signs, a list's marker or a task's box. */
const OPENING = /^ *(> ?)*( *(#{1,6} +|[-*+] +|\d{1,9}[.)] +))?(\[[ xX]\] +)?/;

const INLINE: ReadonlyArray<readonly [RegExp, string]> = [
  [/!\[([^\]]*)\]\([^)]*\)/g, '$1'],
  [/\[([^\]]*)\]\([^)]*\)/g, '$1'],
  [/`([^`]*)`/g, '$1'],
  [/(\*\*|__)(.+?)\1/g, '$2'],
  [/~~(.+?)~~/g, '$1'],
  [/\*(\S(?:.*?\S)?)\*/g, '$1'],
  [/(^|[^\w\\])_(\S(?:.*?\S)?)_(?!\w)/g, '$1$2'],
  [/\\([\\`*_{}[\]()#+\-.!>~|])/g, '$1'],
  [/( {2,}|\\)$/, ''],
];

const lineOf = (line: string) =>
  INLINE.reduce(
    (text, [pattern, by]) => text.replace(pattern, by),
    line.replace(OPENING, ''),
  );

/** The words of some Markdown, line for line, without what marks them. */
export const plainTextOf = (markdown: string): string =>
  markdown
    .split('\n')
    .map((line) => (BARE.test(line) ? '' : lineOf(line)))
    .join('\n');
