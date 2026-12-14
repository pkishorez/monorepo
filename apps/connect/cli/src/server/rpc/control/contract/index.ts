import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { PluginName } from '@kestack/connect-plugin-contract/shared';
import { ESchema } from '@kestack/std-toolkit/eschema';

export const RunningConnection = ESchema.make('RunningConnection', {
  name: Schema.String,
  id: Schema.String,
  url: Schema.NullOr(Schema.String),
}).build();

export class ForceRefused extends Schema.TaggedError<ForceRefused>()(
  'ForceRefused',
  { why: Schema.String },
) {}

export const ConnectionControl = RpcGroup.make(
  Rpc.make('status', { success: RunningConnection.schema }),
  Rpc.make('stop'),
  Rpc.make('force', {
    payload: { plugin: PluginName },
    error: ForceRefused,
  }),
);

export type RunningConnection = typeof RunningConnection.Type;
