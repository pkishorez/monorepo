import { Schema } from 'effect';

const Installed = Schema.Struct({
  file: Schema.String,
  sha256: Schema.String,
  node: Schema.String,
  args: Schema.Array(Schema.String),
});

export type Installed = typeof Installed.Type;

export const installed = {
  schema: Installed,
  default: { file: '', sha256: '', node: '', args: [] },
};

export const isSame = (one: Installed, other: Installed) =>
  one.file === other.file &&
  one.sha256 === other.sha256 &&
  one.node === other.node &&
  one.args.length === other.args.length &&
  one.args.every((arg, at) => arg === other.args[at]);
