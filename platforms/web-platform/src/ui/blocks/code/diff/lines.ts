/*
 * A diff as data: the lines that changed from one text to another, each
 * numbered in the text it is in, and those lines cut into hunks, each a
 * run of changes with a few unchanged lines around it. Made from the two
 * texts, as an edit gives them, or read from a unified patch, as `git
 * diff` and a patch tool write it.
 */

/** One line of a diff: added, removed, or the same in both. */
export type DiffLine = {
  readonly kind: 'added' | 'removed' | 'context';
  readonly text: string;
  /** Its number in the text before; not for an added line. */
  readonly before?: number;
  /** Its number in the text after; not for a removed line. */
  readonly after?: number;
};

/** A run of changes and the unchanged lines around it. */
export type DiffHunk = ReadonlyArray<DiffLine>;

/** Unchanged lines kept on each side of a change. */
export const AROUND = 3;

/**
 * The most cells the comparison may fill, lines before times lines after;
 * past it, everything before is removed and everything after added, as
 * comparing would hold the page.
 */
const MOST_CELLS = 4_000_000;

const linesOf = (text: string): ReadonlyArray<string> =>
  text === '' ? [] : text.replace(/\n$/, '').split('\n');

/** The lines that changed from one text to another, by their longest common run. */
export const diffLines = (
  before: string,
  after: string,
): ReadonlyArray<DiffLine> => {
  const a = linesOf(before);
  const b = linesOf(after);
  // Lines the two share at their start and end are the same: only what
  // lies between is compared.
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let end = 0;
  while (
    end < a.length - start &&
    end < b.length - start &&
    a[a.length - 1 - end] === b[b.length - 1 - end]
  )
    end++;
  const same = (at: number, by: number): DiffLine => ({
    kind: 'context',
    text: a[at]!,
    before: at + 1,
    after: at + by + 1,
  });
  const out: DiffLine[] = [];
  for (let at = 0; at < start; at++) out.push(same(at, 0));
  out.push(...middle(a, b, start, a.length - end, b.length - end));
  for (let at = a.length - end; at < a.length; at++)
    out.push(same(at, b.length - a.length));
  return out;
};

/** The lines between `start` and the ends, compared by their longest common run. */
const middle = (
  a: ReadonlyArray<string>,
  b: ReadonlyArray<string>,
  start: number,
  aEnd: number,
  bEnd: number,
): ReadonlyArray<DiffLine> => {
  const rows = aEnd - start;
  const columns = bEnd - start;
  const removed = (at: number): DiffLine => ({
    kind: 'removed',
    text: a[at]!,
    before: at + 1,
  });
  const added = (at: number): DiffLine => ({
    kind: 'added',
    text: b[at]!,
    after: at + 1,
  });
  if (rows * columns > MOST_CELLS) {
    const out: DiffLine[] = [];
    for (let i = start; i < aEnd; i++) out.push(removed(i));
    for (let j = start; j < bEnd; j++) out.push(added(j));
    return out;
  }
  // How long a common run the rest of each holds, from each place on.
  const width = columns + 1;
  const common = new Uint32Array((rows + 1) * width);
  for (let i = rows - 1; i >= 0; i--)
    for (let j = columns - 1; j >= 0; j--)
      common[i * width + j] =
        a[start + i] === b[start + j]
          ? common[(i + 1) * width + j + 1]! + 1
          : Math.max(common[(i + 1) * width + j]!, common[i * width + j + 1]!);
  const out: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < rows || j < columns) {
    if (i < rows && j < columns && a[start + i] === b[start + j]) {
      out.push({
        kind: 'context',
        text: a[start + i]!,
        before: start + i + 1,
        after: start + j + 1,
      });
      i++;
      j++;
    } else if (
      i < rows &&
      (j === columns ||
        common[(i + 1) * width + j]! >= common[i * width + j + 1]!)
    ) {
      out.push(removed(start + i));
      i++;
    } else {
      out.push(added(start + j));
      j++;
    }
  }
  return out;
};

/**
 * The lines into hunks: each change with `around` unchanged lines on
 * each side, and the unchanged lines further away left out. Lines with
 * no change at all are one hunk of nothing.
 */
export const hunksOf = (
  lines: ReadonlyArray<DiffLine>,
  around = AROUND,
): ReadonlyArray<DiffHunk> => {
  const near = lines.map(() => false);
  lines.forEach((line, at) => {
    if (line.kind === 'context') return;
    for (
      let each = Math.max(0, at - around);
      each <= Math.min(lines.length - 1, at + around);
      each++
    )
      near[each] = true;
  });
  const hunks: DiffLine[][] = [];
  lines.forEach((line, at) => {
    if (!near[at]) return;
    if (at === 0 || !near[at - 1]) hunks.push([]);
    hunks.at(-1)!.push(line);
  });
  return hunks;
};

/**
 * A unified patch's hunks, each numbered from its `@@` header. A hunk
 * ends once it holds the lines its header counts, so a next file's `---`
 * and `+++` are never read as lines of it.
 */
export const parsePatch = (patch: string): ReadonlyArray<DiffHunk> => {
  const hunks: DiffLine[][] = [];
  let hunk: DiffLine[] | null = null;
  let before = 0;
  let after = 0;
  let beforeLeft = 0;
  let afterLeft = 0;
  for (const line of patch.split('\n')) {
    const header = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(line);
    if (header) {
      before = Number(header[1]);
      beforeLeft = Number(header[2] ?? 1);
      after = Number(header[3]);
      afterLeft = Number(header[4] ?? 1);
      hunk = [];
      hunks.push(hunk);
      continue;
    }
    if (hunk === null) continue;
    const text = line.slice(1);
    if (line.startsWith('+') && afterLeft > 0) {
      hunk.push({ kind: 'added', text, after: after++ });
      afterLeft--;
    } else if (line.startsWith('-') && beforeLeft > 0) {
      hunk.push({ kind: 'removed', text, before: before++ });
      beforeLeft--;
    } else if (
      // A blank line in a hunk is an unchanged one whose space was trimmed.
      (line.startsWith(' ') || line === '') &&
      beforeLeft > 0 &&
      afterLeft > 0
    ) {
      hunk.push({ kind: 'context', text, before: before++, after: after++ });
      beforeLeft--;
      afterLeft--;
    }
    if (beforeLeft === 0 && afterLeft === 0) hunk = null;
  }
  return hunks.filter((each) => each.length > 0);
};

/** How many lines the hunks add and remove. */
export const countOf = (
  hunks: ReadonlyArray<DiffHunk>,
): { readonly added: number; readonly removed: number } => {
  let added = 0;
  let removed = 0;
  for (const hunk of hunks)
    for (const line of hunk)
      if (line.kind === 'added') added++;
      else if (line.kind === 'removed') removed++;
  return { added, removed };
};
