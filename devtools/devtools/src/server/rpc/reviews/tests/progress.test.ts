import { describe, expect, it } from 'vitest';

import { changesOf, progressOf } from '../../contract/index.js';

const files = [
  { path: 'a.ts', hash: 'a2' },
  { path: 'b.ts', hash: 'b1' },
  { path: 'c.ts', hash: 'c1' },
  { path: 'd.ts', hash: 'd1' },
];

describe('review progress', () => {
  it('has nothing reviewed, changed or new before the first mark', () => {
    const progress = progressOf(files, []);
    expect(progress).toMatchObject({
      total: 4,
      reviewed: 0,
      changed: 0,
      fresh: 0,
    });
    expect([...progress.states.values()]).toEqual([
      'unreviewed',
      'unreviewed',
      'unreviewed',
      'unreviewed',
    ]);
  });

  it('counts a file whose contents changed since I marked it as unreviewed again, and one I never saw as new', () => {
    const progress = progressOf(files, [
      { path: 'a.ts', hash: 'a1', reviewed: true },
      { path: 'b.ts', hash: 'b1', reviewed: true },
      { path: 'c.ts', hash: 'c0', reviewed: false },
    ]);
    expect(progress).toMatchObject({
      total: 4,
      reviewed: 1,
      changed: 1,
      fresh: 1,
    });
    expect(Object.fromEntries(progress.states)).toEqual({
      'a.ts': 'changed',
      'b.ts': 'reviewed',
      'c.ts': 'unreviewed',
      'd.ts': 'new',
    });
  });

  it('marks the chosen files, and records every other file not yet seen', () => {
    expect(
      changesOf(
        files,
        [{ path: 'c.ts', hash: 'c1', reviewed: false }],
        ['a.ts', 'b.ts'],
        true,
      ),
    ).toEqual({
      inserted: [
        { path: 'a.ts', hash: 'a2', reviewed: true },
        { path: 'b.ts', hash: 'b1', reviewed: true },
        { path: 'd.ts', hash: 'd1', reviewed: false },
      ],
      updated: [],
    });
  });

  it('writes only the rows that change when a folder is marked, updating the ones it has', () => {
    const marked = [
      { path: 'a.ts', hash: 'a2', reviewed: true },
      { path: 'b.ts', hash: 'b1', reviewed: false },
      { path: 'c.ts', hash: 'c0', reviewed: true },
      { path: 'd.ts', hash: 'd1', reviewed: false },
    ];
    expect(
      changesOf(files, marked, ['a.ts', 'b.ts', 'c.ts', 'd.ts'], true),
    ).toEqual({
      inserted: [],
      updated: [
        { path: 'b.ts', hash: 'b1', reviewed: true },
        { path: 'c.ts', hash: 'c1', reviewed: true },
        { path: 'd.ts', hash: 'd1', reviewed: true },
      ],
    });
    expect(changesOf(files, marked, ['a.ts'], true)).toEqual({
      inserted: [],
      updated: [],
    });
  });
});
