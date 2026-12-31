import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { CardFrames } from '../contract/index.ts';
import { PretendCard } from './pretend-card.tsx';

const State = Schema.Struct({ open: Schema.Int });

export const cardFrames = Fake.make({
  name: 'cardFrames',
  state: State,
  initial: { open: 0 },
  controls: {},
  layer: (state) =>
    Layer.succeed(CardFrames)({
      show: ({ shown, tool }, into, chat) =>
        Effect.gen(function* () {
          const run = Effect.runPromiseWith(yield* Effect.context<never>());
          yield* Effect.acquireRelease(
            Effect.sync(() => {
              const root = createRoot(into);
              flushSync(() =>
                root.render(
                  <PretendCard
                    shown={shown}
                    tool={tool}
                    call={(name, args) =>
                      run(
                        Effect.mapError(
                          chat.call(name, args),
                          ({ message }) => new Error(message),
                        ),
                      )
                    }
                  />,
                ),
              );
              return root;
            }),
            (root) => Effect.sync(() => root.unmount()),
          );
          yield* Effect.acquireRelease(
            SubscriptionRef.update(state, ({ open }) => ({ open: open + 1 })),
            () =>
              SubscriptionRef.update(state, ({ open }) => ({ open: open - 1 })),
          );
          yield* chat.sized(into.scrollHeight);
        }),
    }),
});
