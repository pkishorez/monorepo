import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { delimiter, dirname, join } from 'node:path';
import { Option, Schema } from 'effect';

const COMMAND = 'connect-app';

const decodePackage = Schema.decodeUnknownOption(
  Schema.fromJsonString(
    Schema.Struct({
      dependencies: Schema.Record(Schema.String, Schema.String),
      devDependencies: Schema.optionalKey(
        Schema.Record(Schema.String, Schema.String),
      ),
    }),
  ),
);

export const findSdk = (searchPath: string): Sdk | null => {
  const command = searchPath
    .split(delimiter)
    .filter((folder) => folder !== '')
    .map((folder) => join(folder, COMMAND))
    .find((file) => existsSync(file));
  if (command === undefined) return null;
  const folder = dirname(dirname(realpathSync(command)));
  const file = join(folder, 'package.json');
  if (!existsSync(file) || !existsSync(join(folder, 'starter'))) return null;
  const found = Option.getOrNull(decodePackage(readFileSync(file, 'utf8')));
  return found === null
    ? null
    : {
        folder,
        uses: Object.keys({
          ...found.dependencies,
          ...found.devDependencies,
        }).filter((name) => existsSync(join(folder, 'node_modules', name))),
      };
};

export interface Sdk {
  readonly folder: string;
  readonly uses: ReadonlyArray<string>;
}
