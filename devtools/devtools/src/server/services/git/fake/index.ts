import { Effect, Layer } from 'effect';

import { ChangesRefused } from '../../../rpc/contract/index.js';
import type {
  Branches,
  ChangedFile,
  Commits,
  Diff,
} from '../../../rpc/contract/index.js';
import { Git, type Changes, type Tally } from '../contract/index.js';

export const git = (data: FakeGitData) => {
  const fetched: Array<number> = [];
  const hashed: Array<number> = [];
  const changes: Changes = {
    summary: `${data.files.length} files`,
    files: data.files,
    context: [],
    commits: null,
  };
  const known = (path: string): Effect.Effect<Diff, ChangesRefused> =>
    data.files.some((file) => file.path === path)
      ? Effect.succeed({ patches: [{ path, patch: data.patch }] })
      : Effect.fail(new ChangesRefused({ message: `${path} has no changes.` }));
  return {
    fetched,
    hashed,
    layer: Layer.succeed(Git)({
      origin: () => Effect.succeed(data.origin),
      fetch: () =>
        Effect.sync(() => {
          fetched.push(data.fetchedAt ?? 0);
          return { fetchedAt: data.fetchedAt };
        }),
      pullRequest: (_, { number, base, headOid }) =>
        Effect.sync(() => {
          fetched.push(number);
          return {
            _tag: 'Between' as const,
            base: `origin/${base}`,
            head: headOid,
          };
        }),
      hashes: () =>
        Effect.sync(() => {
          hashed.push(1);
          return data.files;
        }),
      tally: (folder) => {
        const tally = data.tallies[folder];
        return tally === undefined
          ? Effect.fail(
              new ChangesRefused({ message: `${folder} is no worktree.` }),
            )
          : Effect.succeed(tally);
      },
      branches: () => Effect.succeed(data.branches),
      commits: () => Effect.succeed(data.commits),
      changes: () => Effect.succeed(changes),
      diff: (_, __, path) => known(path),
      file: (_, __, path) =>
        Effect.succeed({ _tag: 'Text' as const, text: `${path}\n` }),
    }),
  };
};

export type FakeGit = ReturnType<typeof git>;

export interface FakeGitData {
  readonly origin: string | null;
  readonly fetchedAt: number | null;
  readonly tallies: Readonly<Record<string, Tally>>;
  readonly branches: Branches;
  readonly commits: Commits;
  readonly files: ReadonlyArray<ChangedFile>;
  readonly patch: string;
}
