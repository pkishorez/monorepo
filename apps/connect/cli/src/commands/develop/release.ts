import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { Console, Effect, Option, Schema } from 'effect';
import { contentHash } from '@kestack/connect-plugin-contract/package';
import {
  newestLogged,
  RELEASE_LOG_FILE,
  type ReleaseLog,
  ReleaseLogJson,
  releaseVersion,
  unloggedLine,
} from '@kestack/connect-cloud-contract/releases';
import { Build } from '../../services/build/contract/index.js';
import { readAll } from '../../services/releases/real/index.js';
import type { Wiring } from '../shared.js';

const shown = (path: string) => relative(process.cwd(), path) || '.';

const decodeLog = Schema.decodeUnknownEffect(ReleaseLogJson);

const encodeLog = Schema.encodeEffect(ReleaseLogJson);

const pretty = (json: string) =>
  `${JSON.stringify(JSON.parse(json), null, 2)}\n`;

export const logOf = (root: string) => {
  const file = join(root, RELEASE_LOG_FILE);
  return Effect.try({
    try: () => (existsSync(file) ? readFileSync(file, 'utf8') : '[]'),
    catch: (cause) => new Error(`Could not read ${file}`, { cause }),
  }).pipe(
    Effect.flatMap((text) =>
      decodeLog(text).pipe(
        Effect.mapError(
          (cause) => new Error(`${file} is not a list of releases`, { cause }),
        ),
      ),
    ),
  );
};

const writeLog = (root: string, log: ReleaseLog) => {
  const file = join(root, RELEASE_LOG_FILE);
  return encodeLog(log).pipe(
    Effect.flatMap((json) =>
      Effect.try(() => writeFileSync(file, pretty(json))),
    ),
    Effect.mapError((cause) => new Error(`Could not write ${file}`, { cause })),
    Effect.as(file),
  );
};

export const builtOf = (root: string) =>
  Effect.gen(function* () {
    const built = yield* Effect.flatMap(Build, (each) => each.build(root));
    const files = yield* readAll(built.out).pipe(
      Effect.mapError(
        (error) => new Error(`Could not read ${error.path}: ${error.message}`),
      ),
    );
    return { built, files, hash: yield* contentHash(files) };
  });

const today = () => new Date().toISOString().slice(0, 10);

export const release =
  (wiring: Wiring) => (folder: string, flags: ReleaseFlags) =>
    Effect.gen(function* () {
      const root = resolve(folder);
      const { built, hash } = yield* builtOf(root);
      const log = yield* logOf(root);
      const unlogged = unloggedLine(built.name, hash, log);
      if (unlogged === null)
        return yield* Console.log(
          flags.check
            ? `${built.name} is up to date: its ${RELEASE_LOG_FILE} ends at ${releaseVersion(hash)}, as it builds now`
            : `${built.name} is released already as ${releaseVersion(hash)}: nothing changed since ${newestLogged(log)?.date ?? 'then'}`,
        );
      if (flags.check) return yield* Effect.fail(new Error(unlogged));
      if (Option.isNone(flags.message))
        return yield* Effect.fail(
          new Error(
            `${built.name} changed since its last release: say what changed with -m "<what changed>"`,
          ),
        );
      const file = yield* writeLog(root, [
        ...log,
        { hash, note: flags.message.value, date: today() },
      ]);
      yield* Console.log(
        `Released ${built.name} as ${releaseVersion(hash)}: written to ${shown(file)}`,
      );
    }).pipe(Effect.provide(wiring.build));

export interface ReleaseFlags {
  readonly message: Option.Option<string>;
  readonly check: boolean;
}
