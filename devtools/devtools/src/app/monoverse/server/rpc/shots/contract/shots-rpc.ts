import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';

import { At } from '../../project/contract/index.js';
import {
  LookedSchema,
  ShotEventSchema,
  ShotSizeSchema,
  ShotsError,
} from './shots.js';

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
