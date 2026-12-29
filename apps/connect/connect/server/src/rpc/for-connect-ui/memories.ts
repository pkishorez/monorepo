import { Effect, Stream } from 'effect';
import { MemoriesCalls } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { answered, notReady } from './shared.ts';
import type { RunningServer } from './shared.ts';

export const memoriesHandlers = (server: RunningServer) => {
  const { operations } = server.children.assistant.children.memories;
  return MemoriesCalls.toLayer({
    'Memories.Watch': () =>
      Stream.unwrap(Effect.map(operations.memories(), Stream.fromQueue)).pipe(
        Stream.mapError(notReady),
      ),
    'Memories.Add': (one) => answered(Effect.asVoid(operations.remember(one))),
    'Memories.Change': (one) => answered(operations.change(one)),
    'Memories.Forget': (one) => answered(Effect.asVoid(operations.forget(one))),
    'Memories.Restore': (one) => answered(operations.restore(one)),
  });
};
