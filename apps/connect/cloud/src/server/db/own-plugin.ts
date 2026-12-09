import { Schema } from 'effect';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import { PackageFiles, PluginHash, PluginUses } from '@kestack/connect-plugin';

export const OwnVersion = Schema.Struct({
  hash: PluginHash,
  title: Schema.String,
  about: Schema.String,
  mcp: Schema.Boolean,
  minCli: Schema.String,
  uses: PluginUses,
  files: PackageFiles,
  tables: Schema.NullOr(Schema.String),
  uploadedAt: Schema.Finite,
});
export type OwnVersion = typeof OwnVersion.Type;

export const OwnPluginRecord = EntityESchema.make('OwnPlugin', 'name', {
  userId: Schema.String,
  versions: Schema.Array(OwnVersion),
  deletedAt: Schema.NullOr(Schema.Finite),
}).build();

export type OwnPluginRecord = typeof OwnPluginRecord.Type;
