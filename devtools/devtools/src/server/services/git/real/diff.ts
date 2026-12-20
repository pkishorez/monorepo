import { Effect } from 'effect';

import type { ChangedFile } from '../../../rpc/contract/index.js';
import type { Changes, Range } from '../contract/index.js';
import {
  foldersOf,
  numstatIn,
  patchesIn,
  pathsIn,
  plural,
  rawIn,
} from './parse.js';
import { run } from './run.js';
import { uncommittedFiles } from './status.js';

const between = (range: Range) =>
  range._tag === 'Between' ? [`${range.base}...${range.head}`] : ['HEAD'];

const contextOf = (
  folder: string,
  args: ReadonlyArray<string>,
  files: ReadonlyArray<ChangedFile>,
) => {
  const changed = new Set(files.map(({ path }) => path));
  return run(folder, args).pipe(
    Effect.map((text) => pathsIn(text).filter((path) => !changed.has(path))),
  );
};

export const hashesBetween = (folder: string, base: string, head: string) =>
  run(folder, [
    'diff',
    '--raw',
    '-z',
    '--no-renames',
    '--abbrev=40',
    `${base}...${head}`,
  ]).pipe(
    Effect.map((raw) => rawIn(raw).map(({ path, hash }) => ({ path, hash }))),
  );

const committedFiles = (folder: string, range: string) =>
  Effect.gen(function* () {
    const [raw, counts] = yield* Effect.all(
      [
        run(folder, [
          'diff',
          '--raw',
          '-z',
          '--no-renames',
          '--abbrev=40',
          range,
        ]),
        run(folder, ['diff', '--numstat', '-z', '--no-renames', range]),
      ],
      { concurrency: 'unbounded' },
    );
    const numbers = numstatIn(counts);
    return rawIn(raw).map((file): ChangedFile => ({
      ...file,
      added: numbers.get(file.path)?.added ?? 0,
      removed: numbers.get(file.path)?.removed ?? 0,
    }));
  });

export const changes = (folder: string, range: Range) =>
  Effect.gen(function* () {
    if (range._tag === 'Worktree') {
      const files = yield* uncommittedFiles(range.folder);
      const result: Changes = {
        summary: `${plural(files.length, 'file')} · ${plural(foldersOf(files.map(({ path }) => path)), 'folder')}`,
        files,
        commits: null,
        context: yield* contextOf(
          range.folder,
          ['ls-files', '-z', '--cached', '--others', '--exclude-standard'],
          files,
        ),
      };
      return result;
    }
    const [files, count, base, head] = yield* Effect.all(
      [
        committedFiles(folder, `${range.base}...${range.head}`),
        run(folder, ['rev-list', '--count', `${range.base}..${range.head}`]),
        run(folder, ['merge-base', range.base, range.head]),
        run(folder, ['rev-parse', '--verify', `${range.head}^{commit}`]),
      ],
      { concurrency: 'unbounded' },
    );
    const result: Changes = {
      summary: `${plural(Number(count.trim()), 'commit')} · ${plural(files.length, 'file')}`,
      files,
      commits: { base: base.trim(), head: head.trim() },
      context: yield* contextOf(
        folder,
        ['ls-tree', '-r', '-z', '--name-only', range.head],
        files,
      ),
    };
    return result;
  });

const untrackedUnder = (folder: string, path: string) =>
  run(folder, [
    'ls-files',
    '-z',
    '--others',
    '--exclude-standard',
    '--',
    path,
  ]).pipe(Effect.map(pathsIn));

export const diff = (folder: string, range: Range, path: string) =>
  Effect.gen(function* () {
    const at = range._tag === 'Worktree' ? range.folder : folder;
    const tracked = yield* run(at, [
      'diff',
      '--no-renames',
      ...between(range),
      '--',
      path,
    ]);
    const untracked =
      range._tag === 'Worktree'
        ? yield* Effect.forEach(yield* untrackedUnder(at, path), (one) =>
            run(at, ['diff', '--no-index', '--', '/dev/null', one], {
              ok: [0, 1],
            }),
          )
        : [];
    const patches = patchesIn([tracked, ...untracked].join(''));
    return {
      patches: [...patches].sort((one, other) =>
        one.path.localeCompare(other.path),
      ),
    };
  });
