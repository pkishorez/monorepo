import {
  existsSync,
  readdirSync,
  readFileSync,
  realpathSync,
  statSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { Effect, Layer } from 'effect';
import { TABLES_FILE } from '@kestack/connect-plugin-contract/package';
import { Build, BuildFailed } from '../contract/index.js';
import { buildPackage } from './package.js';
import { runTool } from './tools.js';

const messageOf = (cause: unknown) =>
  cause instanceof Error ? cause.message : String(cause);

const build = (folder: string) =>
  Effect.tryPromise({
    try: () => buildPackage(realpathSync(resolve(folder))),
    catch: (cause) => new BuildFailed({ message: messageOf(cause) }),
  }).pipe(
    Effect.map(({ out, pkg, entries }) => ({
      out,
      name: pkg.name,
      entries,
      files: readdirSync(out)
        .sort()
        .map((file) => ({ file, bytes: statSync(join(out, file)).size })),
      tables: existsSync(join(out, TABLES_FILE))
        ? readFileSync(join(out, TABLES_FILE), 'utf8')
        : null,
    })),
  );

export const layer = Layer.succeed(
  Build,
  Build.of({
    build,
    typecheck: (folder) =>
      runTool(resolve(folder), { package: 'typescript', bin: 'tsc' }, [
        '--noEmit',
      ]),
    test: (folder) =>
      runTool(resolve(folder), { package: 'vitest', bin: 'vitest' }, ['run']),
  }),
);
