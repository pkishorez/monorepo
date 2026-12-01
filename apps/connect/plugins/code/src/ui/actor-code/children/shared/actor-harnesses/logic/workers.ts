import { Effect, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { codeAt, plainly } from '../../../../logic/shared/index.ts';
import type { HarnessesShape } from './shared/index.ts';

export const workers: WorkersOf<typeof HarnessesShape> = {
  cards: {
    while: ({ model }) => model.unlisted === null,
    run: (self) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        const code = yield* codeAt(model.key);
        yield* Stream.runForEach(code.Harnesses(), (cards) =>
          self.send({ _tag: 'CardsListed', cards }),
        );
      }).pipe(
        Effect.scoped,
        Effect.catch((error) =>
          self.send({ _tag: 'CardsUnlisted', why: plainly(error).message }),
        ),
      ),
  },
};
