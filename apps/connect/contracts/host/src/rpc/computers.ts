import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import {
  ComputerKind,
  PluginStatus,
} from '@kestack/connect-plugin-contract/shared';
import { Id } from './refused.js';

export const Storage = Schema.Literals(['ephemeral', 'persistent']);
export type Storage = typeof Storage.Type;

export const Computer = Schema.Struct({
  id: Id,
  name: Schema.String,
  online: Schema.Boolean,
  kind: Schema.NullOr(ComputerKind),
  version: Schema.NullOr(Schema.String),
  status: Schema.NullOr(PluginStatus),
  updateRequired: Schema.optionalKey(Schema.Boolean),
});
export type Computer = typeof Computer.Type;

export const ComputersState = Schema.Struct({
  account: Schema.String,
  storage: Storage,
  computers: Schema.Array(Computer),
});
export type ComputersState = typeof ComputersState.Type;

export const ComputersRpc = RpcGroup.make(
  Rpc.make('Computers', {
    success: ComputersState,
    stream: true,
  }),
);
