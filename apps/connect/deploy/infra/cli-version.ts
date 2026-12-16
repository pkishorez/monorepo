import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Schema } from 'effect';
import { CliReleaseJson } from '@kestack/connect-cloud-contract/releases';

const CLI_PACKAGE = new URL('../../cli/package.json', import.meta.url);

const CliPackage = Schema.Struct({
  version: Schema.String,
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
