import { Effect, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { botAt } from '../../../logic/shared/index.ts';
import { listingOn, type NewChatShape } from './shared/index.ts';

export const workers: WorkersOf<typeof NewChatShape> = {
  mcps: {
    each: listingOn,
    run: (self, key) =>
      Effect.gen(function* () {
        const bot = yield* botAt(key);
        yield* Stream.runForEach(bot.Mcps(), (mcps) =>
          self.send({ _tag: 'McpsListed', mcps }),
        );
      }).pipe(
        Effect.scoped,
        Effect.catch(() =>
          self.send({
            _tag: 'McpsUnlisted',
            reason: 'Couldn’t list the MCPs your Computers offer.',
          }),
        ),
      ),
  },
};
