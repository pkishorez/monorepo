import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import {
  InstanceName,
  InstanceStatuses,
  PluginName,
} from '@kestack/connect-plugin';
import { Listing } from '@kestack/connect-registry';
import { PluginNotAdded, PluginNotRemoved, PluginSource } from './local.js';

export { PluginNotAdded, PluginNotRemoved, PluginSource } from './local.js';

export class NoSuchInstance extends Schema.TaggedError<NoSuchInstance>()(
  'NoSuchInstance',
  { plugin: Schema.String, name: Schema.String },
) {}

export const OfInstance = Schema.Struct({
  plugin: PluginName,
  name: InstanceName,
});

export const ComputerApi = RpcGroup.make(
  Rpc.make('ReportNow', { success: Schema.Void }),
  Rpc.make('Statuses', { success: InstanceStatuses, stream: true }),
  Rpc.make('Log', {
    payload: OfInstance,
    success: Schema.Array(Schema.String),
    error: NoSuchInstance,
  }),
  Rpc.make('Restart', {
    payload: OfInstance,
    success: Schema.Void,
    error: NoSuchInstance,
  }),
  Rpc.make('AddPlugin', {
    payload: { source: PluginSource },
    success: Listing,
    error: PluginNotAdded,
  }),
  Rpc.make('RemovePlugin', {
    payload: { name: PluginName },
    success: Schema.Void,
    error: PluginNotRemoved,
  }),
);

export type OfInstance = typeof OfInstance.Type;
