import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Store } from '@kestack/std-toolkit/replica';
import { BotReplica, droppedKeys, Instance } from './shared/index.ts';

export const drop = Command.make('drop', {
  args: Schema.Struct({ live: Schema.Array(Instance) }),
  run: ({ live }) =>
    Effect.gen(function* () {
      const store = yield* Store;
      const saved = (yield* store.list)
        .filter(({ replica }) => replica === BotReplica.name)
        .map(({ key }) => key);
      const keys = droppedKeys(saved, live);
      yield* Effect.forEach(keys, (key) => store.remove(BotReplica, key), {
        discard: true,
      });
      return { _tag: 'Dropped' as const, keys };
    }).pipe(
      Effect.catch(() =>
        Effect.succeed({ _tag: 'Dropped' as const, keys: [] }),
      ),
    ),
});
