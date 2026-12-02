import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import {
  InstanceName,
  InstanceStatuses,
  PluginName,
} from '../../heartbeat/contract/index.js';
import { CustomPlugin, NoSuchCustom } from './custom.js';

export {
  CUSTOM_PREFIX,
  CustomManifest,
  CustomName,
  CustomPlugin,
  customPlugin,
  isCustom,
  NoSuchCustom,
} from './custom.js';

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
  Rpc.make('Customs', { success: Schema.Array(CustomPlugin), stream: true }),
  Rpc.make('CustomPage', {
    payload: { plugin: PluginName },
    success: Schema.Struct({ html: Schema.String }),
    error: NoSuchCustom,
  }),
);

export type OfInstance = typeof OfInstance.Type;
