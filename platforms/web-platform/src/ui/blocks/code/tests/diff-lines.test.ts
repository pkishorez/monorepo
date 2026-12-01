import { describe, expect, it } from 'vitest';
import { countOf, diffLines, hunksOf, parsePatch } from '../diff/lines.ts';

/*
 * A diff as data: lines added, removed and kept, each numbered in its
 * text; cut into hunks with three unchanged lines around each change; or
 * read from a unified patch.
 */

const kinds = (lines: ReadonlyArray<{ kind: string; text: string }>) =>
  lines.map(({ kind, text }) => `${kind[0]} ${text}`);

describe('diffLines', () => {
  it('marks what changed, and numbers each line in its own text', () => {
    const lines = diffLines('a\nb\nc\n', 'a\nB\nc\nd\n');
    expect(kinds(lines)).toEqual(['c a', 'r b', 'a B', 'c c', 'a d']);
    expect(lines[1]).toMatchObject({ before: 2 });
    expect(lines[2]).toMatchObject({ after: 2 });
    expect(lines[3]).toMatchObject({ before: 3, after: 3 });
  });

  it('is all added from nothing, and all removed to nothing', () => {
    expect(kinds(diffLines('', 'x\ny'))).toEqual(['a x', 'a y']);
    expect(kinds(diffLines('x', ''))).toEqual(['r x']);
  });
});

describe('hunksOf', () => {
  it('keeps three unchanged lines around a change, and leaves the rest out', () => {
    const before = Array.from({ length: 20 }, (_, at) => `line ${at + 1}`);
    const after = [...before];
    after[1] = 'two';
    after[17] = 'eighteen';
    const hunks = hunksOf(diffLines(before.join('\n'), after.join('\n')));
    expect(hunks).toHaveLength(2);
    expect(hunks[0]!.map((line) => line.text)).toEqual([
      'line 1',
      'line 2',
      'two',
      'line 3',
      'line 4',
      'line 5',
    ]);
    expect(hunks[1]!.at(-1)?.text).toBe('line 20');
  });

  it('is nothing where nothing changed', () => {
    expect(hunksOf(diffLines('same', 'same'))).toEqual([]);
  });
});

describe('parsePatch', () => {
  it('reads each hunk, numbered from its header, and stops at the next file', () => {
    const patch = [
      'diff --git a/x.ts b/x.ts',
      '--- a/x.ts',
      '+++ b/x.ts',
      '@@ -10,3 +10,3 @@ function f() {',
      ' keep',
      '-old',
      '+new',
      '',
      '--- a/y.ts',
      '+++ b/y.ts',
      '@@ -1 +1,2 @@',
      ' first',
      '+second',
    ].join('\n');
    const hunks = parsePatch(patch);
    expect(hunks.map(kinds)).toEqual([
      ['c keep', 'r old', 'a new', 'c '],
      ['c first', 'a second'],
    ]);
    expect(hunks[0]![2]).toMatchObject({ after: 11 });
    expect(countOf(hunks)).toEqual({ added: 2, removed: 1 });
  });
});
