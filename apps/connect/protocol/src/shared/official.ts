import { Schema } from 'effect';
import { PluginName } from './names.js';

export const OfficialApp = Schema.Struct({
  name: PluginName,
  title: Schema.String,
  about: Schema.String,
  note: Schema.String,
  builtAt: Schema.NullOr(Schema.Finite),
  version: Schema.NullOr(Schema.String),
});
export type OfficialApp = typeof OfficialApp.Type;
