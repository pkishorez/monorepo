import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';

import { Refused } from './refused.js';

export { Refused } from './refused.js';

export const CloudForServer = RpcGroup.make(
  Rpc.make('Join', {
    payload: {
      computer: Schema.String,
      name: Schema.String,
      machine: Schema.String,
    },
    success: Schema.Struct({ passKey: Schema.String }),
    error: Refused,
  }),
  Rpc.make('Tunnel', {
    payload: { computer: Schema.String },
    success: Schema.Struct({ token: Schema.String, address: Schema.String }),
    error: Refused,
  }),
  Rpc.make('SetAddress', {
    payload: { computer: Schema.String, address: Schema.String },
    error: Refused,
  }),
  Rpc.make('Apps', {
    payload: { computer: Schema.String },
    success: Schema.Struct({
      apps: Schema.Array(
        Schema.Struct({
          name: Schema.String,
          version: Schema.String,
          url: Schema.String,
          sha256: Schema.String,
        }),
      ),
    }),
    error: Refused,
  }),
);
