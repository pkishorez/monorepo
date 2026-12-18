import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';

import { ShotEventSchema, ShotSizeSchema, ShotsError } from './shots.js';

export const SHOTS_RPC_PATH = '/rpc/kabuki/shots';

export const ShotsRpc = RpcGroup.make(
  Rpc.make('SaveShots', {
    payload: {
      url: Schema.String,
      folder: Schema.String,
      sizes: Schema.Array(ShotSizeSchema),
      story: Schema.NullOr(Schema.String),
      atOnce: Schema.NullOr(Schema.Number),
      scale: Schema.NullOr(Schema.Number),
    },
    success: ShotEventSchema,
    error: ShotsError,
    stream: true,
  }),
);
