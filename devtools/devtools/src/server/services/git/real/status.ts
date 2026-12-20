import { Effect } from 'effect';

import type { ChangedFile } from '../../../rpc/contract/index.js';
import type { Tally } from '../contract/index.js';
import {
  DELETED,
  foldersOf,
  nameStatusIn,
  numstatIn,
  pathsIn,
} from './parse.js';
import { run } from './run.js';

const untrackedLines = (folder: string, path: string) =>
  run(
    folder,
    ['diff', '--no-index', '--numstat', '-z', '--', '/dev/null', path],
    { ok: [0, 1] },
  ).pipe(
    Effect.map((text) => [...numstatIn(text).values()][0]?.added ?? 0),
    Effect.orElseSucceed(() => 0),
  );

const filesIn = (folder: string) =>
  Effect.gen(function* () {
    const [names, counts, untracked] = yield* Effect.all(
      [
        run(folder, ['diff', 'HEAD', '--name-status', '-z', '--no-renames']),
        run(folder, ['diff', 'HEAD', '--numstat', '-z', '--no-renames']),
        run(folder, ['ls-files', '--others', '--exclude-standard', '-z']),
      ],
      { concurrency: 'unbounded' },
    );
    const numbers = numstatIn(counts);
    const tracked = nameStatusIn(names).map((file) => ({
      ...file,
      added: numbers.get(file.path)?.added ?? 0,
      removed: numbers.get(file.path)?.removed ?? 0,
    }));
    const added = yield* Effect.forEach(
      pathsIn(untracked),
      (path) =>
        Effect.map(untrackedLines(folder, path), (lines) => ({
          path,
          status: 'added' as const,
          added: lines,
          removed: 0,
        })),
      { concurrency: 8 },
    );
    return [...tracked, ...added].sort((one, other) =>
      one.path.localeCompare(other.path),
    );
  });

export const tally = (folder: string) =>
  Effect.map(filesIn(folder), (files): Tally => ({
    files: files.length,
    folders: foldersOf(files.map(({ path }) => path)),
    added: files.reduce((sum, { added }) => sum + added, 0),
    removed: files.reduce((sum, { removed }) => sum + removed, 0),
  }));

export const uncommittedFiles = (folder: string) =>
  Effect.gen(function* () {
    const files = yield* filesIn(folder);
    const present = files.filter(({ status }) => status !== 'deleted');
    const hashes =
      present.length === 0
        ? []
        : (yield* run(folder, ['hash-object', '--stdin-paths'], {
            input: `${present.map(({ path }) => path).join('\n')}\n`,
          }))
            .trim()
            .split('\n');
    const hashOf = new Map(present.map(({ path }, at) => [path, hashes[at]!]));
    return files.map((file): ChangedFile => ({
      ...file,
      hash: hashOf.get(file.path) ?? DELETED,
    }));
  });

export const isUntracked = (folder: string, path: string) =>
  run(folder, ['ls-files', '--error-unmatch', '--', path], {
    ok: [0, 1],
  }).pipe(Effect.map((found) => found.trim() === ''));
