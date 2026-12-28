import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Refused } from './refused.ts';

const SafeArea = Schema.Struct({
  top: Schema.Finite,
  right: Schema.Finite,
  bottom: Schema.Finite,
  left: Schema.Finite,
});

export const ScreenCalls = RpcGroup.make(
  Rpc.make('Watch', {
    success: Schema.Struct({ safeArea: SafeArea }),
    error: Refused,
    stream: true,
  }),
  Rpc.make('HoldUntilBack', { error: Refused, stream: true }),
).prefix('Screen.');

export type SafeArea = typeof SafeArea.Type;
