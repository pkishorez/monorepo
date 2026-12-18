import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';

export class Refused extends Schema.TaggedError<Refused>()('Refused', {
  why: Schema.String,
}) {}

export const HubHost = RpcGroup.make(
  Rpc.make('Look', {
    success: Schema.Struct({
      theme: Schema.Literals(['light', 'dark']),
      edges: Schema.Struct({
        top: Schema.Finite,
        right: Schema.Finite,
        bottom: Schema.Finite,
        left: Schema.Finite,
      }),
    }),
    stream: true,
  }),
  Rpc.make('Computers', {
    success: Schema.Array(
      Schema.Struct({
        id: Schema.String,
        name: Schema.String,
        ready: Schema.Boolean,
        why: Schema.NullOr(Schema.String),
      }),
    ),
    stream: true,
  }),
  Rpc.make('Reach', {
    payload: { computer: Schema.String },
    success: Schema.Struct({
      address: Schema.String,
      pass: Schema.String,
      expiresAt: Schema.Finite,
    }),
    error: Refused,
  }),
);
