import { readFile, realpath } from 'node:fs/promises';
import { basename, dirname, isAbsolute, join } from 'node:path';

import { Effect } from 'effect';

import { BuildRefused, type Buildable } from '../contract/index.js';

export const SCRIPT = 'build:fake';

interface Manifest {
  readonly name?: string;
  readonly scripts?: Readonly<Record<string, string>>;
}

const refused = (message: string) => new BuildRefused({ message });

const manifestIn = (folder: string) =>
  Effect.tryPromise({
    try: async () => {
      const text = await readFile(join(folder, 'package.json'), 'utf8').catch(
        (cause: NodeJS.ErrnoException) => {
          if (cause.code === 'ENOENT') return null;
          throw cause;
        },
      );
      return text === null ? null : (JSON.parse(text) as Manifest);
    },
    catch: () => refused(`Can’t read ${join(folder, 'package.json')}.`),
  });

const nearest = (
  folder: string,
): Effect.Effect<
  { readonly folder: string; readonly manifest: Manifest } | null,
  BuildRefused
> =>
  Effect.flatMap(manifestIn(folder), (manifest) => {
    if (manifest !== null) return Effect.succeed({ folder, manifest });
    const above = dirname(folder);
    return above === folder ? Effect.succeed(null) : nearest(above);
  });

export const find = (given: string): Effect.Effect<Buildable, BuildRefused> =>
  Effect.gen(function* () {
    if (!isAbsolute(given))
      return yield* refused('The folder must be an absolute path.');
    const at = yield* Effect.tryPromise({
      try: () => realpath(given),
      catch: () => refused(`There is no folder at ${given}.`),
    });
    const found = yield* nearest(at);
    if (found === null)
      return yield* refused(`${given} is not inside a package.`);
    const { folder, manifest } = found;
    const name = manifest.name ?? basename(folder);
    if (manifest.scripts?.[SCRIPT] === undefined)
      return yield* refused(
        `${name} has no fake: its package.json has no ${SCRIPT} script.`,
      );
    return { folder, name };
  });
