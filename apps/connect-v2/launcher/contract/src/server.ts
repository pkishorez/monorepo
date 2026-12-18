import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';

export class Refused extends Schema.TaggedError<Refused>()('Refused', {
  why: Schema.String,
}) {}

export const LauncherForServer = RpcGroup.make(
  Rpc.make('Token', {
    success: Schema.Struct({ token: Schema.String }),
    error: Refused,
  }),
  Rpc.make('Place', {
    success: Schema.Struct({ cloud: Schema.String, folder: Schema.String }),
  }),
  Rpc.make('Check', {
    success: Schema.Struct({ updating: Schema.Boolean }),
    error: Refused,
  }),
);
