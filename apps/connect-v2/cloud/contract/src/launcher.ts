import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';

import { Refused } from './refused.js';

export { Refused } from './refused.js';

export const CloudForLauncher = RpcGroup.make(
  Rpc.make('Latest', {
    payload: { machine: Schema.String },
    success: Schema.Struct({
      version: Schema.String,
      url: Schema.String,
      sha256: Schema.String,
      launcher: Schema.String,
    }),
    error: Refused,
  }),
);
