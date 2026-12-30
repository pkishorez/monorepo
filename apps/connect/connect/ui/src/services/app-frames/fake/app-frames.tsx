import { createRoot } from 'react-dom/client';
import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { AppFrames } from '../contract/index.ts';
import { PretendApp } from './pretend-app.tsx';

const State = Schema.Struct({ open: Schema.Array(Schema.String) });

export const appFrames = Fake.make({
  name: 'appFrames',
  state: State,
  initial: { open: [] },
  controls: {},
  layer: (state) =>
    Layer.succeed(AppFrames)({
      show: ({ id, name }, into) =>
        Effect.gen(function* () {
          yield* Effect.acquireRelease(
            Effect.sync(() => {
              const root = createRoot(into, { identifierPrefix: `${id}-` });
              root.render(<PretendApp name={name} />);
              return root;
            }),
            (root) => Effect.sync(() => root.unmount()),
          );
          yield* Effect.acquireRelease(
            SubscriptionRef.update(state, ({ open }) => ({
              open: [...open, id],
            })),
            () =>
              SubscriptionRef.update(state, ({ open }) => ({
                open: open.filter((one) => one !== id),
              })),
          );
        }),
    }),
});
