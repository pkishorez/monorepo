import { Schema } from 'effect';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import {
  PluginName,
  PluginSource,
} from '@kestack/connect-plugin-contract/shared';

const SourceV1 = Schema.Union([
  Schema.Struct({
    _tag: Schema.Literal('GitHub'),
    owner: Schema.String.check(
      Schema.isPattern(/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/),
    ),
    repo: Schema.String.check(
      Schema.isPattern(/^(?!\.{1,2}$)[A-Za-z0-9._-]{1,100}$/),
    ),
    plugin: PluginName,
  }),
  Schema.Struct({
    _tag: Schema.Literal('Folder'),
    path: Schema.NonEmptyString.check(Schema.isMaxLength(1024)),
  }),
]);

export const PluginRecord = EntityESchema.make('Plugin', 'name', {
  userId: Schema.String,
  source: SourceV1,
  official: Schema.Boolean,
  off: Schema.Array(Schema.String),
})
  .evolve('v2', { source: PluginSource }, (v1) => v1)
  .build();

export type PluginRecord = typeof PluginRecord.Type;
