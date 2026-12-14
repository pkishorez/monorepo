import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { PluginName } from '@kestack/connect-plugin-contract/shared';
import { Statuses } from '@kestack/connect-plugin-contract/shared';

export class NoSuchPlugin extends Schema.TaggedError<NoSuchPlugin>()(
  'NoSuchPlugin',
  { plugin: Schema.String },
) {}

export const OfPlugin = Schema.Struct({ plugin: PluginName });

export const ComputerApi = RpcGroup.make(
  Rpc.make('ReportNow', { success: Schema.Void }),
  Rpc.make('Statuses', { success: Statuses, stream: true }),
  Rpc.make('Log', {
    payload: OfPlugin,
    success: Schema.Array(Schema.String),
    error: NoSuchPlugin,
  }),
  Rpc.make('Restart', {
    payload: OfPlugin,
    success: Schema.Void,
    error: NoSuchPlugin,
  }),
);

export type OfPlugin = typeof OfPlugin.Type;
