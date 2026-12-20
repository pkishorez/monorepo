import { describe, expect, it } from 'vitest';
import type { ChangedFile } from '../../../../../../../server/rpc/contract/index.js';
import { marked } from '../shared/index.js';

const SOURCE = { _tag: 'PullRequest', number: 157 } as const;

const files: ReadonlyArray<ChangedFile> = ['a/one.ts', 'a/two.ts', 'b.ts'].map(
  (path) => ({ path, status: 'modified', added: 1, removed: 1, hash: path }),
);

describe('marked', () => {
  it('marks a whole folder with one mutation', () => {
    expect(
      marked('kestack', SOURCE, files, [], ['a/one.ts', 'a/two.ts'], true),
    ).toHaveLength(1);
  });

  it('sends nothing when every file is already as asked', () => {
    const marks = files.map(({ path, hash }) => ({
      path,
      hash,
      reviewed: true,
    }));
    expect(
      marked('kestack', SOURCE, files, marks, ['a/one.ts', 'a/two.ts'], true),
    ).toHaveLength(0);
    expect(marked('kestack', null, files, [], ['b.ts'], true)).toHaveLength(0);
  });
});
