import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Refused } from './refused.ts';

export const MemorySeen = Schema.Struct({
  memoryId: Schema.String,
  text: Schema.String,
});

const OneMemory = { memoryId: Schema.String };

export const MemoriesCalls = RpcGroup.make(
  Rpc.make('Watch', {
    success: Schema.Array(MemorySeen),
    error: Refused,
    stream: true,
  }),
  Rpc.make('Forget', { payload: OneMemory, error: Refused }),
  Rpc.make('Restore', { payload: OneMemory, error: Refused }),
).prefix('Memories.');

export type MemorySeen = typeof MemorySeen.Type;
