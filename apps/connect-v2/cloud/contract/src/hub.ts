import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';

import { Refused } from './refused.js';

export { Refused } from './refused.js';

const Newest = Schema.Struct({ version: Schema.String, why: Schema.String });

export const CloudForHub = RpcGroup.make(
  Rpc.make('Overview', {
    success: Schema.Struct({
      connect: Schema.Struct({ chosen: Schema.String, newest: Newest }),
      apps: Schema.Array(
        Schema.Struct({
          name: Schema.String,
          title: Schema.String,
          chosen: Schema.NullOr(Schema.String),
          newest: Schema.NullOr(Newest),
          offOn: Schema.Array(Schema.String),
        }),
      ),
      computers: Schema.Array(
        Schema.Struct({
          id: Schema.String,
          name: Schema.String,
          address: Schema.NullOr(Schema.String),
        }),
      ),
    }),
    error: Refused,
  }),
  Rpc.make('Pass', {
    payload: { computer: Schema.String },
    success: Schema.Struct({
      pass: Schema.String,
      expiresAt: Schema.Finite,
    }),
    error: Refused,
  }),
  Rpc.make('ChooseConnect', {
    payload: { version: Schema.String },
    error: Refused,
  }),
  Rpc.make('ChooseApp', {
    payload: { app: Schema.String, version: Schema.String },
    error: Refused,
  }),
  Rpc.make('RemoveApp', {
    payload: { app: Schema.String },
    error: Refused,
  }),
  Rpc.make('TurnApp', {
    payload: {
      app: Schema.String,
      computer: Schema.String,
      on: Schema.Boolean,
    },
    error: Refused,
  }),
  Rpc.make('RemoveComputer', {
    payload: { computer: Schema.String },
    error: Refused,
  }),
);
