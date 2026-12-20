import { Effect } from 'effect';

import type { ChangedFile } from '../../../rpc/contract/index.js';
import type { Changes, Range } from '../contract/index.js';
import {
  ancestorsOf,
  foldersOf,
  numstatIn,
  patchesIn,
  pathsIn,
  plural,
  rawIn,
  treeIn,
} from './parse.js';
import { run } from './run.js';
import { uncommittedFiles } from './status.js';

const between = (range: Range) =>
  range._tag === 'Between' ? [`${range.base}...${range.head}`] : ['HEAD'];

const contextOf = (
  folder: string,
  tree: string,
  files: ReadonlyArray<ChangedFile>,
) => {
  const folders = ancestorsOf(files.map(({ path }) => path));
  if (folders.length === 0) return Effect.succeed([]);
  const changed = new Set(files.map(({ path }) => path));
  return run(folder, [
    'ls-tree',
    '-z',
    tree,
    '--',
    ...folders.map((one) => `${one}/`),
  ]).pipe(
    Effect.map((text) =>
      treeIn(text).filter(
        (entry) => !changed.has(entry.path) && !folders.includes(entry.path),
      ),
    ),
    Effect.orElseSucceed(() => []),
  );
};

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
        context: yield* contextOf(range.folder, 'HEAD', files),
      };
      return result;
    }
    const [files, count] = yield* Effect.all(
      [
        committedFiles(folder, `${range.base}...${range.head}`),
        run(folder, ['rev-list', '--count', `${range.base}..${range.head}`]),
      ],
      { concurrency: 'unbounded' },
    );
    const result: Changes = {
      summary: `${plural(Number(count.trim()), 'commit')} · ${plural(files.length, 'file')}`,
      files,
      context: yield* contextOf(folder, range.head, files),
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
