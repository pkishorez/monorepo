import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';

export const PATH = '/rpc/for-connect-server';

export const CloudForConnectServer = RpcGroup.make(
  Rpc.make('About', {
    success: Schema.Struct({
      name: Schema.String,
      version: Schema.String,
      description: Schema.String,
    }),
  }),
);
