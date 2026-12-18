import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, dirname } from 'node:path';

import { Effect, Semaphore } from 'effect';

import type { Project } from '../../contracts/projects/index.js';

const MOST = 12;

export const recentFile = (file: string) =>
  Effect.gen(function* () {
    const oneWrite = yield* Semaphore.make(1);
    const read = Effect.promise(() =>
      readFile(file, 'utf8').then(
        (text) => JSON.parse(text) as ReadonlyArray<string>,
        () => [] as ReadonlyArray<string>,
      ),
    );
    const write = (paths: ReadonlyArray<string>) =>
      Effect.promise(async () => {
        await mkdir(dirname(file), { recursive: true });
        await writeFile(file, `${JSON.stringify(paths, null, 2)}\n`);
      });
    const change = (
      next: (paths: ReadonlyArray<string>) => ReadonlyArray<string>,
    ) =>
      oneWrite.withPermit(Effect.flatMap(read, (paths) => write(next(paths))));
    return {
      list: Effect.map(read, (paths) =>
        paths.map((path): Project => ({ path, name: basename(path) })),
      ),
      add: (path: string) =>
        change((paths) =>
          [path, ...paths.filter((one) => one !== path)].slice(0, MOST),
        ),
    };
  });
