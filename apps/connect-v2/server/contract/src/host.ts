import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';

export const ServerHost = RpcGroup.make(
  Rpc.make('Place', {
    success: Schema.Struct({
      computer: Schema.Struct({ id: Schema.String, name: Schema.String }),
      folder: Schema.String,
      listenOn: Schema.String,
    }),
  }),
  Rpc.make('SetStatus', {
    payload: {
      status: Schema.Literals(['ready', 'failed']),
      why: Schema.NullOr(Schema.String),
    },
  }),
);
