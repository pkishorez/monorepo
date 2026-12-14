import { Clock, Effect } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { Here } from '../../../../services/here/contract/index.js';
import { type AboutShape, builtKeysOf, nextWordingIn } from './shared/index.js';

export const workers: WorkersOf<typeof AboutShape> = {
  persisted: {
    run: (self) =>
      Effect.gen(function* () {
        const here = yield* Here;
        const persisted = yield* here.persisted;
        yield* self.send({ _tag: 'PersistedKnown', persisted });
      }),
  },
  ticking: {
    each: builtKeysOf,
    run: (self, key) =>
      Effect.forever(
        Effect.gen(function* () {
          const now = yield* Clock.currentTimeMillis;
          yield* self.send({ _tag: 'Ticked', now });
          yield* Effect.sleep(nextWordingIn(Number(key), now));
        }),
      ),
  },
};
