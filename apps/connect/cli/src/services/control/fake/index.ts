import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { Control } from '../contract/index.js';

export const ControlState = Schema.Struct({
  answering: Schema.Boolean,
  stopAsked: Schema.Boolean,
  plugins: Schema.Boolean,
  forceAsked: Schema.NullOr(Schema.String),
  forced: Schema.Array(Schema.String),
});

export const control = Fake.make({
  name: 'control',
  state: ControlState,
  initial: {
    answering: false,
    stopAsked: false,
    plugins: false,
    forceAsked: null,
    forced: [],
  },
  controls: {
    Stop: Fake.control(ControlState, Schema.Struct({}), (_, state) =>
      Effect.flatMap(SubscriptionRef.get(state), (now) =>
        now.answering
          ? SubscriptionRef.set(state, { ...now, stopAsked: true })
          : Effect.fail('Connect is not answering its control socket'),
      ),
    ),
    ForceUpdate: Fake.control(
      ControlState,
      Schema.Struct({ plugin: Schema.String }),
      ({ plugin }, state) =>
        Effect.flatMap(SubscriptionRef.get(state), (now) =>
          now.plugins
            ? SubscriptionRef.set(state, { ...now, forceAsked: plugin })
            : Effect.fail('Connect is not running its Plugins yet'),
        ),
    ),
  },
  layer: (state) =>
    Layer.succeed(
      Control,
      Control.of({
        answer: (answers) =>
          Effect.gen(function* () {
            yield* Effect.acquireRelease(
              SubscriptionRef.update(state, (now) => ({
                ...now,
                answering: true,
                stopAsked: false,
              })),
              () =>
                SubscriptionRef.update(state, (now) => ({
                  ...now,
                  answering: false,
                })),
            );
            yield* SubscriptionRef.changes(state).pipe(
              Stream.filter((now) => now.stopAsked),
              Stream.runForEach(() =>
                Effect.andThen(
                  answers.stop,
                  SubscriptionRef.update(state, (now) => ({
                    ...now,
                    stopAsked: false,
                  })),
                ),
              ),
              Effect.forkScoped,
            );
          }),
        answerPlugins: (answers) =>
          Effect.gen(function* () {
            yield* Effect.acquireRelease(
              SubscriptionRef.update(state, (now) => ({
                ...now,
                plugins: true,
                forceAsked: null,
              })),
              () =>
                SubscriptionRef.update(state, (now) => ({
                  ...now,
                  plugins: false,
                })),
            );
            yield* SubscriptionRef.changes(state).pipe(
              Stream.map((now) => now.forceAsked),
              Stream.changes,
              Stream.filter((plugin) => plugin !== null),
              Stream.runForEach((plugin) =>
                answers.force(plugin).pipe(
                  Effect.as(true),
                  Effect.orElseSucceed(() => false),
                  Effect.flatMap((kept) =>
                    SubscriptionRef.update(state, (now) => ({
                      ...now,
                      forceAsked: null,
                      forced: kept
                        ? [...now.forced.filter((p) => p !== plugin), plugin]
                        : now.forced,
                    })),
                  ),
                ),
              ),
              Effect.forkScoped,
            );
          }),
      }),
    ),
});

export type ControlState = typeof ControlState.Type;
