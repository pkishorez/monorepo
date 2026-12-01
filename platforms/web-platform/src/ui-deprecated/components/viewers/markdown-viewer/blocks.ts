/*
 * Markdown cut into its top-level blocks, so each is parsed and drawn on
 * its own, and text growing at its end, as it streams, parses again only
 * its last block. Joining two blocks never changes how they read, cutting
 * one may, so a cut is made only where a block surely starts: after a
 * blank line outside a fenced code block, at a line flush with the left
 * edge that cannot carry on what is above it, as a list's next item or a
 * table's next row could. Text with link references, footnotes or HTML
 * that carries on past blank lines, which reach across blocks, is not cut
 * at all.
 */

/** A line opening or closing a fenced code block: its fence. */
const FENCE = /^ {0,3}(`{3,}|~{3,})/;

/**
 * What reaches across blocks: a link reference or footnote definition,
 * `[name]: …`, `[^1]: …`, or HTML that carries on past blank lines, as a
 * comment or a `<pre>` does.
 */
const ACROSS = /^ {0,3}(\[[^\]\n]+\]:|<(!--|(pre|script|style|textarea)\b))/im;

/** A list's item, which may carry on a list above it. */
const ITEM = /^([-*+]|\d{1,9}[.)])(\s|$)/;

/**
 * A list item a paragraph's line may run into: a bullet, or a number short
 * enough not to be a year.
 */
const RUN_ON_ITEM = /^([-*+]|\d{1,3}[.)]) +\S/;

/** Whether a line flush with the left edge starts a block of its own. */
const startsBlock = (line: string) =>
  /^\S/.test(line) && !ITEM.test(line) && !line.startsWith('|');

export const blocksOf = (text: string): ReadonlyArray<string> => {
  if (ACROSS.test(text)) return [text];
  const lines = text.split('\n');
  const blocks: string[] = [];
  let start = 0;
  let fence: string | null = null;
  let blank = false;
  for (let at = 0; at < lines.length; at++) {
    const line = lines[at]!;
    const opens = FENCE.exec(line)?.[1];
    if (fence !== null) {
      // Closed by a fence as long, of the same mark, with nothing after it.
      if (
        opens !== undefined &&
        opens[0] === fence[0] &&
        opens.length >= fence.length &&
        line.trim() === opens
      )
        fence = null;
      continue;
    }
    if (line.trim() === '') {
      blank = true;
      continue;
    }
    if (blank && at > start && startsBlock(line)) {
      blocks.push(lines.slice(start, at).join('\n'));
      start = at;
    }
    blank = false;
    if (opens !== undefined) fence = opens;
  }
  blocks.push(lines.slice(start).join('\n'));
  return blocks;
};

/*
 * A list set apart from the paragraph line just above it. A model often
 * writes a label, then on the next line `2. …`: in CommonMark an ordered
 * list that starts at anything but 1 can't interrupt a paragraph, so its
 * items would read as one run-on paragraph. A blank line goes before an
 * item whose line follows a plain paragraph's, flush with the left edge;
 * never inside a fenced code block, and never inside a list, where the
 * line above is an item's or carries one on. Each line is decided by the
 * lines above it only, so text growing at its end never changes how what
 * came before it reads.
 */
export const listsApart = (text: string): string => {
  if (!text.includes('\n')) return text;
  const out: string[] = [];
  let fence: string | null = null;
  let starts = true;
  let prose = false;
  for (const line of text.split('\n')) {
    out.push(line);
    const opens = FENCE.exec(line)?.[1];
    if (fence !== null) {
      if (
        opens !== undefined &&
        opens[0] === fence[0] &&
        opens.length >= fence.length &&
        line.trim() === opens
      ) {
        fence = null;
        starts = true;
      }
      continue;
    }
    if (opens !== undefined) {
      fence = opens;
      prose = false;
    } else if (line.trim() === '') {
      starts = true;
      prose = false;
      continue;
    } else if (RUN_ON_ITEM.test(line)) {
      if (prose) out.splice(-1, 0, '');
      prose = false;
    } else if (starts) {
      prose = /^[^\s#>|<]/.test(line);
    }
    starts = false;
  }
  return out.join('\n');
};
