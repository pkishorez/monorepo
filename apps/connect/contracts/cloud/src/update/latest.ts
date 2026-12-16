import { Schema } from 'effect';

export const CLI_LATEST_PATH = '/rpc/cli/latest';

export const CliLatest = Schema.Struct({
  version: Schema.String,
  generations: Schema.Record(Schema.String, Schema.Int),
  url: Schema.String,
  sha256: Schema.String,
});
export type CliLatest = typeof CliLatest.Type;
