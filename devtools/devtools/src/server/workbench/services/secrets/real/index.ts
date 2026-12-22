import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Effect, Layer, Schema } from 'effect';
import { Secrets } from '../contract/index.js';

const Stored = Schema.fromJsonString(
  Schema.Record(Schema.String, Schema.Record(Schema.String, Schema.String)),
);

export const secretsLayer = ({
  dataFolder,
}: {
  readonly dataFolder: string;
}) => {
  const file = join(dataFolder, 'secrets.json');
  const stored = (): typeof Stored.Type => {
    try {
      return Schema.decodeUnknownSync(Stored)(readFileSync(file, 'utf8'));
    } catch (cause) {
      if (cause instanceof Error && 'code' in cause && cause.code === 'ENOENT')
        return {};
      throw cause;
    }
  };
  return Layer.succeed(Secrets)({
    keep: (project, values) =>
      Effect.sync(() => {
        const now = stored();
        const next = { ...now, [project]: { ...now[project], ...values } };
        mkdirSync(dataFolder, { recursive: true });
        writeFileSync(`${file}.next`, JSON.stringify(next, null, 2), {
          mode: 0o600,
        });
        renameSync(`${file}.next`, file);
      }),
    read: (project) => Effect.sync(() => stored()[project] ?? {}),
  });
};
