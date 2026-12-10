import { Schema } from 'effect';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import { PluginSource } from '@kestack/connect-protocol/package';

export const PluginRecord = EntityESchema.make('Plugin', 'name', {
  userId: Schema.String,
  source: PluginSource,
  official: Schema.Boolean,
  off: Schema.Array(Schema.String),
}).build();

export type PluginRecord = typeof PluginRecord.Type;
