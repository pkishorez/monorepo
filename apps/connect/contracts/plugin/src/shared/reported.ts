import { Schema } from 'effect';
import { Reach } from './names.js';
import { Detail, PluginStatus } from './status.js';

export const ReportedPlugin = Schema.Struct({
  version: Schema.String.check(Schema.isMaxLength(128)),
  title: Schema.String.check(Schema.isMaxLength(200)),
  reach: Schema.optionalKey(Reach),
  takesLinks: Schema.optionalKey(Schema.Boolean),
  actions: Schema.optionalKey(Schema.Int),
  status: PluginStatus,
  update: Schema.NullOr(Detail),
});
export type ReportedPlugin = typeof ReportedPlugin.Type;
