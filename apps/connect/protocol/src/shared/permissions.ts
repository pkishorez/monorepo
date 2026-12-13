import { Schema } from 'effect';
import { KeyName } from './agent.js';

export const Permissions = Schema.Struct({
  keys: Schema.optionalKey(Schema.Array(KeyName)),
  agents: Schema.optionalKey(Schema.Boolean),
  files: Schema.optionalKey(Schema.Boolean),
  network: Schema.optionalKey(Schema.Boolean),
});
export type Permissions = typeof Permissions.Type;
