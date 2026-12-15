import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';

import { At } from '../../project/contract/index.js';
import { LookedSchema, ShotEventSchema, ShotsError } from './shots.js';

export const ShotsRpc = RpcGroup.make(
  Rpc.make('LookAtShots', {
    payload: { ...At, path: Schema.String },
    success: LookedSchema,
    error: ShotsError,
  }),
  Rpc.make('TakeShots', {
    payload: {
      ...At,
      path: Schema.String,
      url: Schema.String,
      story: Schema.NullOr(Schema.String),
    },
    success: ShotEventSchema,
    error: ShotsError,
    stream: true,
  }),
);
