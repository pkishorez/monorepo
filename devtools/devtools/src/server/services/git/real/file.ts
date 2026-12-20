import { readFile, stat } from 'node:fs/promises';
import { isAbsolute, join, normalize } from 'node:path';

import { Effect } from 'effect';

import {
  ChangesRefused,
  MAX_FILE_SIZE,
  type FileContents,
} from '../../../rpc/contract/index.js';
import type { Range } from '../contract/index.js';
import { run } from './run.js';

const outside = (path: string) =>
  isAbsolute(path) || normalize(path).split('/').includes('..');

const contentsOf = (text: string, size: number): FileContents =>
  text.includes('\0') ? { _tag: 'Binary', size } : { _tag: 'Text', text };

const onDisk = (folder: string, path: string) =>
  Effect.tryPromise({
    try: async (): Promise<FileContents> => {
      const at = join(folder, path);
      const { size } = await stat(at);
      return size > MAX_FILE_SIZE
        ? { _tag: 'TooBig', size }
        : contentsOf(await readFile(at, 'utf8'), size);
    },
    catch: () => new ChangesRefused({ message: `${path} can’t be read.` }),
  });

const inCommit = (folder: string, head: string, path: string) =>
  Effect.gen(function* () {
    const object = `${head}:${path}`;
    const size = Number(
      (yield* run(folder, ['cat-file', '-s', object])).trim(),
    );
    return size > MAX_FILE_SIZE
      ? ({ _tag: 'TooBig', size } as const)
      : contentsOf(yield* run(folder, ['cat-file', 'blob', object]), size);
  });

export const file = (folder: string, range: Range, path: string) =>
  outside(path)
    ? Effect.fail(
        new ChangesRefused({ message: `${path} is outside the project.` }),
      )
    : range._tag === 'Worktree'
      ? onDisk(range.folder, path)
      : inCommit(folder, range.head, path);
