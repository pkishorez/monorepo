import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Effect, Schema } from 'effect';
import { belowMinimum } from '@kestack/connect-protocol/package';
import { where } from './stage.ts';

const PLUGINS = fileURLToPath(new URL('../../plugins/', import.meta.url));

const REPOSITORY = 'github.com/pkishorez/monorepo';

const CLI_PACKAGE = new URL('../../cli/package.json', import.meta.url);

const CliPackage = Schema.Struct({
  version: Schema.String,
  minCli: Schema.optional(Schema.String),
});

export const officialNames = (): ReadonlyArray<string> =>
  existsSync(PLUGINS)
    ? readdirSync(PLUGINS)
        .filter((name) => existsSync(join(PLUGINS, name, 'package.json')))
        .sort()
    : [];

export const official = () =>
  JSON.stringify(
    Object.fromEntries(
      officialNames().map((name) => [name, `${REPOSITORY}#${name}`]),
    ),
  );

export const minCli = Effect.gen(function* () {
  const pkg = Schema.decodeUnknownSync(Schema.fromJsonString(CliPackage))(
    readFileSync(fileURLToPath(CLI_PACKAGE), 'utf8'),
  );
  if (pkg.minCli === undefined) return '';
  if (!belowMinimum(pkg.version, pkg.minCli)) return pkg.minCli;
  const at = yield* where;
  const unpublished = `The CLI package's \`minCli\`, ${pkg.minCli}, is newer than its version, ${pkg.version}`;
  if (at.stage === 'prod') return yield* Effect.die(new Error(unpublished));
  yield* Effect.logWarning(
    `${unpublished}: until that CLI is published, stage ${at.stage} answers every CLI.`,
  );
  return '';
});
