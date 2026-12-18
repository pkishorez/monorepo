import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';

export class Refused extends Schema.TaggedError<Refused>()('Refused', {
  why: Schema.String,
}) {}

export const ServerApi = RpcGroup.make(
  Rpc.make('Status', {
    success: Schema.Struct({
      connect: Schema.String,
      updating: Schema.Boolean,
      apps: Schema.Array(
        Schema.Struct({
          name: Schema.String,
          version: Schema.String,
          status: Schema.Literals(['starting', 'ready', 'failed']),
          why: Schema.NullOr(Schema.String),
        }),
      ),
    }),
    stream: true,
  }),
  Rpc.make('Check', {
    success: Schema.Struct({ updating: Schema.Boolean }),
    error: Refused,
  }),
);
