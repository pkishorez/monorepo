import { Schema } from 'effect';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import { PackageFiles } from '@kestack/connect-plugin-contract/package';
import {
  PluginHash,
  PluginUses,
} from '@kestack/connect-plugin-contract/shared';

const PackageFilesV1 = Schema.Struct({
  'server.mjs': Schema.optionalKey(PluginHash),
  'ui.mjs': Schema.optionalKey(PluginHash),
  'ui.css': Schema.optionalKey(PluginHash),
  'icon.svg': Schema.optionalKey(PluginHash),
});

const versionFields = {
  hash: PluginHash,
  title: Schema.String,
  about: Schema.String,
  mcp: Schema.Boolean,
  minCli: Schema.String,
  uses: PluginUses,
  tables: Schema.NullOr(Schema.String),
  uploadedAt: Schema.Finite,
};

const OwnVersionV1 = Schema.Struct({
  ...versionFields,
  files: PackageFilesV1,
});

export const OwnVersion = Schema.Struct({
  ...versionFields,
  files: PackageFiles,
  fresh: Schema.Boolean,
});
export type OwnVersion = typeof OwnVersion.Type;

export const OwnPluginRecord = EntityESchema.make('OwnPlugin', 'name', {
  userId: Schema.String,
  versions: Schema.Array(OwnVersionV1),
  deletedAt: Schema.NullOr(Schema.Finite),
})
  .evolve(
    'v2',
    {
      versions: Schema.Array(OwnVersion),
      tablesSeen: Schema.Array(Schema.String),
    },
    (v1) => ({
      ...v1,
      versions: v1.versions.map((version) => ({ ...version, fresh: false })),
      tablesSeen: [
        ...new Set(
          v1.versions.flatMap((version) =>
            version.tables === null ? [] : [version.tables],
          ),
        ),
      ],
    }),
  )
  .build();

export type OwnPluginRecord = typeof OwnPluginRecord.Type;
