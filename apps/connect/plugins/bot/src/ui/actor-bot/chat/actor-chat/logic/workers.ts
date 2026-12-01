import { Effect, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { botAt } from '../../../logic/shared/index.ts';
import { placeOf, type ChatShape } from './shared/index.ts';

export const workers: WorkersOf<typeof ChatShape> = {
  mcps: {
    while: (data) =>
      placeOf(data).block === null && data.model.unlisted === null,
    run: (self) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        const bot = yield* botAt(model.key);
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
