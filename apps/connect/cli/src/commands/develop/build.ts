import { relative, resolve } from 'node:path';
import { Console, Effect } from 'effect';
import { Build } from '../../services/build/contract/index.js';
import type { Wiring } from '../shared.js';

const sizeOf = (bytes: number) => `${(bytes / 1024).toFixed(1)} kB`;

export const build = (wiring: Wiring) => (folder: string) =>
  Effect.gen(function* () {
    const root = resolve(folder);
    const built = yield* Effect.flatMap(Build, (each) => each.build(root));
    yield* Console.log(
      [
        `Built ${built.name} into ${relative(process.cwd(), built.out) || '.'}`,
        ...built.files.map(({ file, bytes }) => `  ${file}  ${sizeOf(bytes)}`),
      ].join('\n'),
    );
  }).pipe(Effect.provide(wiring.build));
