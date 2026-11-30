import { Effect, Layer, Stream } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import { Store } from '@kestack/std-toolkit/replica';
import { type Device, savedOf } from '../../../logic/shared/index.ts';
import { Account } from '../contract/index.ts';

const same = <A>(a: A, b: A) => JSON.stringify(a) === JSON.stringify(b);

export const accountLayer = (self: SelfOf<typeof Device>) =>
  Layer.effect(
    Account,
    Effect.gen(function* () {
      const store = yield* Store;
      return Account.of({
        saved: Stream.concat(Stream.fromEffect(self.get), self.changes).pipe(
          Stream.map(savedOf),
          Stream.changesWith(same),
        ),
        retry: Effect.asVoid(self.send({ _tag: 'Retried' })),
        clear: store
          .prune([])
          .pipe(
            Effect.ignore,
            Effect.andThen(self.send({ _tag: 'Cleared' })),
            Effect.asVoid,
          ),
      });
    }),
  );
