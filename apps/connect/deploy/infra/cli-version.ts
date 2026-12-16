import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Effect, Schema } from 'effect';
import { belowMinimum } from '@kestack/connect-plugin-contract/shared';
import { CliReleaseJson } from '@kestack/connect-cloud-contract/releases';
import { where } from './stage.ts';

const CLI_PACKAGE = new URL('../../cli/package.json', import.meta.url);

const CliPackage = Schema.Struct({
  version: Schema.String,
  minCli: Schema.optional(Schema.String),
});

const cliPackage = () =>
  Schema.decodeUnknownSync(Schema.fromJsonString(CliPackage))(
    readFileSync(fileURLToPath(CLI_PACKAGE), 'utf8'),
  );

export const newestCli = () => cliPackage().version;

export const cliRelease = (): string | undefined => {
  const file = process.env['CONNECT_CLI'];
  if (file === undefined || file === '') return undefined;
  return Schema.encodeSync(CliReleaseJson)(
    Schema.decodeUnknownSync(CliReleaseJson)(readFileSync(file, 'utf8')),
  );
};

export const minCli = Effect.gen(function* () {
  const pkg = cliPackage();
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
