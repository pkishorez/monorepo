import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { AppCode, AppCodeUnreachable } from '../contract/index.ts';

const State = Schema.Struct({
  kept: Schema.Record(Schema.String, Schema.String),
  held: Schema.Boolean,
  isOut: Schema.Boolean,
});

type State = typeof State.Type;

const change = (to: Partial<State>, description: string) =>
  Fake.control(State, Schema.Struct({}).annotate({ description }), (_, state) =>
    SubscriptionRef.update(state, (now) => ({ ...now, ...to })),
  );

export const appCode = Fake.make({
  name: 'appCode',
  state: State,
  initial: { kept: {}, held: false, isOut: false },
  controls: {
    HoldAppCode: change(
      { held: true },
      'Keeps every download of an App’s screens waiting, until they are let go.',
    ),
    LetAppCodeGo: change(
      { held: false },
      'Lets the downloads held finish, and each new one at once.',
    ),
    TakeAppCodeAway: change(
      { isOut: true },
      'Makes an App’s screens unreachable, unless this device has them.',
    ),
    GiveAppCodeBack: change(
      { isOut: false },
      'Lets an App’s screens be downloaded again.',
    ),
  },
  layer: (state) =>
    Layer.succeed(AppCode)({
      get: ({ id, version }) =>
        Effect.gen(function* () {
          const code = new Blob([`${id} ${version}`], {
            type: 'text/javascript',
          });
          const { kept } = yield* SubscriptionRef.get(state);
          if (kept[id] === version) return code;
          const { isOut } = yield* Fake.until(state, ({ held }) => !held);
          if (isOut)
            return yield* new AppCodeUnreachable({
              message: 'Cloud can’t be reached',
            });
          yield* SubscriptionRef.update(state, (now) => ({
            ...now,
            kept: { ...now.kept, [id]: version },
          }));
          return code;
        }),
    }),
});
