import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Storage } from '../../../../../../../../services/storage/contract/index.ts';

export const persist = Command.make('persist', {
  args: Schema.Struct({}),
  run: () =>
    Effect.flatMap(Storage, (storage) => storage.persist).pipe(
      Effect.as({ _tag: 'PersistEnded' as const }),
    ),
});

export const clear = Command.make('clear', {
  args: Schema.Struct({}),
  run: () =>
    Effect.flatMap(Storage, (storage) => storage.clear).pipe(
      Effect.as({ _tag: 'Cleared' as const }),
      Effect.catch(({ why }) =>
        Effect.succeed({ _tag: 'ClearFailed' as const, why }),
      ),
    ),
});
