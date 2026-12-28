import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Refused } from './refused.ts';

const Pattern = Schema.Literals([
  'light',
  'medium',
  'heavy',
  'success',
  'error',
]);

export const HapticsCalls = RpcGroup.make(
  Rpc.make('Play', { payload: { pattern: Pattern }, error: Refused }),
).prefix('Haptics.');

export type Pattern = typeof Pattern.Type;
