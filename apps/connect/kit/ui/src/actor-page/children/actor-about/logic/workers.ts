import { Clock, Effect } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { type AboutShape, builtKeysOf, nextWordingIn } from './shared/index.js';

export const workers: WorkersOf<typeof AboutShape> = {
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
