import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Refused } from './refused.ts';

const AppServer = Schema.Struct({
  url: Schema.String,
  key: Schema.String,
});

const AppComputer = Schema.Struct({
  computerId: Schema.String,
  name: Schema.String,
  server: Schema.NullOr(AppServer),
});

export const ComputersCalls = RpcGroup.make(
  Rpc.make('Watch', {
    success: Schema.Struct({ computers: Schema.Array(AppComputer) }),
    error: Refused,
    stream: true,
  }),
).prefix('Computers.');

export type AppComputer = typeof AppComputer.Type;
export type AppServer = typeof AppServer.Type;
