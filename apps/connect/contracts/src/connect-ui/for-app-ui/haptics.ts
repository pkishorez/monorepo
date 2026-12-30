import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Refused } from './refused.ts';

const Name = Schema.Literals(['light', 'firm', 'success', 'warning', 'error']);

const Tap = Schema.Struct({
  at: Schema.Finite,
  strength: Schema.Finite,
  crispness: Schema.Finite,
});

const Haptic = Schema.Union([Name, Schema.Array(Tap)]);

export const HapticsCalls = RpcGroup.make(
  Rpc.make('Play', { payload: { haptic: Haptic }, error: Refused }),
).prefix('Haptics.');

export type Haptic = typeof Haptic.Type;
