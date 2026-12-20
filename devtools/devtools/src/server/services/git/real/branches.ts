import { Effect } from 'effect';

import type { Branch, Branches } from '../../../rpc/contract/index.js';
import { commitsIn, leftRightIn, refsIn, type Ref } from './parse.js';
import { run } from './run.js';

const HISTORY = 1000;
const COMMITS = 50;

const rank = (ref: Ref, base: string) =>
  ref.name === base ? 0 : ref.remote ? 2 : 1;

export const parentOf = (
  ref: Ref,
  history: ReadonlyArray<string>,
  refs: ReadonlyArray<Ref>,
  base: string,
) => {
  const at = new Map(history.map((sha, index) => [sha, index]));
  let parent: Ref | null = null;
  let nearest = Infinity;
  for (const other of refs) {
    if (other.name === ref.name || other.tip === ref.tip) continue;
    const index = at.get(other.tip);
    if (index === undefined) continue;
    if (
      index < nearest ||
      (index === nearest &&
        parent !== null &&
        rank(other, base) < rank(parent, base))
    ) {
      parent = other;
      nearest = index;
    }
  }
  return parent?.name ?? null;
};

const baseOf = (folder: string) =>
  run(
    folder,
    ['symbolic-ref', '--quiet', '--short', 'refs/remotes/origin/HEAD'],
    {
      ok: [0, 1, 128],
    },
  ).pipe(Effect.map((name) => name.trim().replace(/^origin\//, '') || 'main'));

const checkedOut = (folder: string) =>
  run(folder, ['worktree', 'list', '--porcelain']).pipe(
    Effect.map((text) => {
      const found = new Map<string, { name: string; main: boolean }>();
      for (const [index, block] of text.split('\n\n').entries()) {
        const lines = block.split('\n');
        const where = lines.find((line) => line.startsWith('worktree '));
        const branch = lines.find((line) => line.startsWith('branch '));
        if (where !== undefined && branch !== undefined)
          found.set(branch.slice('branch refs/heads/'.length), {
            name: where.slice(where.lastIndexOf('/') + 1),
            main: index === 0,
          });
      }
      return found;
    }),
  );

export const branches = (folder: string, remote: boolean) =>
  Effect.gen(function* () {
    const kinds = remote ? ['refs/heads', 'refs/remotes'] : ['refs/heads'];
    const [listed, base, worktrees] = yield* Effect.all(
      [
        run(folder, [
          'for-each-ref',
          '--format=%(refname)%00%(objectname)%00%(upstream:short)%00%(committerdate:unix)',
          ...kinds,
        ]),
        baseOf(folder),
        checkedOut(folder),
      ],
      { concurrency: 'unbounded' },
    );
    const refs = refsIn(listed);
    const merged = new Set(
      (yield* run(
        folder,
        ['for-each-ref', `--merged=${base}`, '--format=%(refname)', ...kinds],
        { ok: [0, 128, 129] },
      ))
        .split('\n')
        .map((ref) => ref.replace(/^refs\/(heads|remotes)\//, '')),
    );
    const found = yield* Effect.forEach(
      refs,
      (ref) =>
        Effect.gen(function* () {
          const history = (yield* run(folder, [
            'rev-list',
            `--max-count=${HISTORY}`,
            ref.tip,
          ]))
            .trim()
            .split('\n');
          const parent = parentOf(ref, history, refs, base);
          const against = parent ?? ref.upstream;
          const counts =
            against === null
              ? { ahead: 0, behind: 0 }
              : leftRightIn(
                  yield* run(
                    folder,
                    [
                      'rev-list',
                      '--left-right',
                      '--count',
                      `${against}...${ref.tip}`,
                    ],
                    { ok: [0, 128] },
                  ),
                );
          const branch: Branch = {
            name: ref.name,
            remote: ref.remote,
            upstream: ref.upstream,
            parent,
            against,
            ...counts,
            worktree: ref.remote ? null : (worktrees.get(ref.name) ?? null),
            main: ref.name === base,
            merged: ref.name !== base && merged.has(ref.name),
            committedAt: ref.committedAt,
          };
          return branch;
        }),
      { concurrency: 8 },
    );
    const result: Branches = { base, branches: found };
    return result;
  });

export const commits = (folder: string, branch: string) =>
  run(folder, [
    'log',
    `--max-count=${COMMITS}`,
    '--format=%H%x00%s%x00%an%x00%ct%x1e',
    branch,
    '--',
  ]).pipe(Effect.map((text) => ({ commits: commitsIn(text) })));
