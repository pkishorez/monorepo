import { Effect, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { Decks } from '../../../services/decks/contract/index.ts';
import type { LibraryShape } from './shared/index.ts';

export const workers: WorkersOf<typeof LibraryShape> = {
  watch: {
    run: (self) =>
      Effect.gen(function* () {
        const decks = yield* Decks;
        yield* self.send({ _tag: 'Located', folder: decks.folder });
        while (true) {
          yield* decks.watch.pipe(
            Stream.runForEach((list) =>
              self.send({ _tag: 'Listed', decks: list }),
            ),
            Effect.catch((error) =>
              self.send({ _tag: 'Unreachable', reason: error.reason }),
            ),
          );
          yield* Effect.sleep('2 seconds');
        }
      }),
  },
};
