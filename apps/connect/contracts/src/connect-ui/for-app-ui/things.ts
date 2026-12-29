import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Refused } from './refused.ts';

export const Thing = Schema.Struct({
  collection: Schema.String,
  id: Schema.String,
  computerId: Schema.String,
});

export const ThingsCalls = RpcGroup.make(
  Rpc.make('Watch', {
    success: Schema.Struct({ thing: Schema.NullOr(Thing) }),
    error: Refused,
    stream: true,
  }),
  Rpc.make('Show', { payload: { thing: Thing }, error: Refused }),
  Rpc.make('Leave', { error: Refused }),
).prefix('Things.');

export type Thing = typeof Thing.Type;
