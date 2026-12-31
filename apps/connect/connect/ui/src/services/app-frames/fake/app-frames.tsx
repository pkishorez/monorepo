import { createRoot } from 'react-dom/client';
import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { AppCrashed, AppFrames } from '../contract/index.ts';
import { PretendApp } from './pretend-app.tsx';

const State = Schema.Struct({
  open: Schema.Array(Schema.String),
  breaks: Schema.Boolean,
});

type State = typeof State.Type;

const WHY = 'Error: No more milk';

const press = (to: Pick<State, 'breaks'>, description: string) =>
  Fake.control(State, Schema.Struct({}).annotate({ description }), (_, state) =>
    SubscriptionRef.update(state, (now) => ({ ...now, ...to })),
  );

export const appFrames = Fake.make({
  name: 'appFrames',
  state: State,
  initial: { open: [], breaks: false },
  controls: {
    CrashApps: press(
      { breaks: true },
      'Crashes the screens of every App that is open, and of each one opened.',
    ),
    MendApps: press({ breaks: false }, 'Lets Apps open again.'),
  },
  layer: (state) =>
    Layer.succeed(AppFrames)({
      show: ({ id, name }, into) =>
        Effect.gen(function* () {
          const untilCrash = Effect.andThen(
            Fake.until(state, ({ breaks }) => breaks),
            Effect.fail(new AppCrashed({ message: WHY })),
          );
          if ((yield* SubscriptionRef.get(state)).breaks)
            return yield* untilCrash;
          yield* Effect.acquireRelease(
            Effect.sync(() => {
              const root = createRoot(into, { identifierPrefix: `${id}-` });
              root.render(<PretendApp name={name} />);
              return root;
            }),
            (root) => Effect.sync(() => root.unmount()),
          );
          yield* Effect.acquireRelease(
            SubscriptionRef.update(state, (now) => ({
              ...now,
              open: [...now.open, id],
            })),
            () =>
              SubscriptionRef.update(state, (now) => ({
                ...now,
                open: now.open.filter((one) => one !== id),
              })),
          );
          return { untilCrash };
        }),
    }),
});
