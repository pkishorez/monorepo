import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';

export const HELLO = 'connect-ui/for-app-ui';

export const ConnectUiForAppUi = RpcGroup.make(
  Rpc.make('About', {
    success: Schema.Struct({
      name: Schema.String,
      version: Schema.String,
      description: Schema.String,
    }),
  }),
);
