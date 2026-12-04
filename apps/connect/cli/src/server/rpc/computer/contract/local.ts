import { Schema } from 'effect';

export const PluginSource = Schema.Union([
  Schema.Struct({ path: Schema.String }),
  Schema.Struct({ url: Schema.String }),
]);
export type PluginSource = typeof PluginSource.Type;

export class PluginNotAdded extends Schema.TaggedError<PluginNotAdded>()(
  'PluginNotAdded',
  { why: Schema.String },
) {}

export class PluginNotRemoved extends Schema.TaggedError<PluginNotRemoved>()(
  'PluginNotRemoved',
  { name: Schema.String, why: Schema.String },
) {}
