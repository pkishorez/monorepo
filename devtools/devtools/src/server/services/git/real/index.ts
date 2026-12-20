import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';

import { Effect, Layer } from 'effect';

import { Git } from '../contract/index.js';
import { branches, commits } from './branches.js';
import { changes, diff } from './diff.js';
import { originIn, repositoryOf } from './parse.js';
import { run } from './run.js';
import { tally } from './status.js';

const fetchedAt = (folder: string) =>
  run(folder, ['rev-parse', '--git-path', 'FETCH_HEAD']).pipe(
    Effect.flatMap((path) =>
      Effect.promise(() =>
        stat(join(folder, path.trim())).then(
          (found) => found.mtimeMs,
          () => null,
        ),
      ),
    ),
    Effect.orElseSucceed(() => null),
  );

export const gitLayer = Layer.succeed(Git)({
  origin: (folder) =>
    Effect.promise(() =>
      readFile(join(folder, '.git', 'config'), 'utf8').then(
        (config) => {
          const url = originIn(config);
          return url === null ? null : repositoryOf(url);
        },
        () => null,
      ),
    ),
  fetch: (folder) =>
    Effect.gen(function* () {
      const before = yield* fetchedAt(folder);
      const fetched = yield* run(folder, ['fetch', '--quiet', 'origin']).pipe(
        Effect.as(true),
        Effect.orElseSucceed(() => false),
      );
      return { fetchedAt: fetched ? yield* fetchedAt(folder) : before };
    }),
  pullRequest: (folder, { number, base, headOid }) =>
    run(folder, ['cat-file', '-t', headOid], { ok: [0, 1, 128] }).pipe(
      Effect.flatMap((type) =>
        type.trim() === 'commit'
          ? Effect.void
          : run(folder, [
              'fetch',
              '--quiet',
              'origin',
              `+refs/pull/${number}/head:refs/devtools/pull/${number}`,
            ]).pipe(Effect.asVoid),
      ),
      Effect.as({
        _tag: 'Between' as const,
        base: `origin/${base}`,
        head: headOid,
      }),
    ),
  tally,
  branches,
  commits,
  changes,
  diff,
});
