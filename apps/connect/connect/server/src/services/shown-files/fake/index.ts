import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { ShownFiles } from '../contract/index.ts';
import { fileFinder, linksWith } from '../shared/index.ts';
import type { Found } from '../shared/index.ts';

const State = Schema.Struct({ ended: Schema.Finite });

export const shownFiles = Fake.make({
  name: 'shownFiles',
  state: State,
  initial: { ended: 0 },
  controls: {
    EndLinks: Fake.control(
      State,
      Schema.Struct({}).annotate({
        description:
          'Ends every address given so far, as half a day or a restart does.',
      }),
      (_, state) =>
        SubscriptionRef.update(state, ({ ended }) => ({ ended: ended + 1 })),
    ),
  },
  layer: (state) =>
    Layer.effect(ShownFiles)(
      Effect.gen(function* () {
        const { find } = yield* fileFinder;
        const given = new Map<string, string>();
        const end = Effect.sync(() => {
          for (const address of given.values()) URL.revokeObjectURL(address);
          given.clear();
        });
        yield* Effect.addFinalizer(() => end);
        yield* SubscriptionRef.changes(state).pipe(
          Stream.drop(1),
          Stream.runForEach(() => end),
          Effect.forkScoped({ startImmediately: true }),
        );
        const addressFor = ({ place, file }: Found) =>
          Effect.gen(function* () {
            const key = JSON.stringify([place, file.tag]);
            const known = given.get(key);
            if (known !== undefined) return known;
            const data = yield* Stream.mkUint8Array(
              file.read({ at: 0, bytes: file.bytes }),
            ).pipe(Effect.orDie);
            const address = URL.createObjectURL(
              new Blob([data], {
                type: file.isInline
                  ? file.mediaType
                  : 'application/octet-stream',
              }),
            );
            given.set(key, address);
            return address;
          });
        return {
          links: linksWith(find, addressFor),
          open: () => Effect.succeed(null),
        };
      }),
    ),
});
