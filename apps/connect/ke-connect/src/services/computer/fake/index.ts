import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { PluginStatuses } from '../../../server/rpc/heartbeat/contract/index.js';
import { Computer } from '../contract/index.js';

export const ComputerState = Schema.Struct({
  socket: Schema.NullOr(Schema.String),
  statuses: PluginStatuses,
  reportsAsked: Schema.Finite,
  restartAsked: Schema.NullOr(Schema.String),
});

const notAnswering = 'Connect is not answering its Computer API';

export const computer = Fake.make({
  name: 'computer',
  state: ComputerState,
  initial: { socket: null, statuses: {}, reportsAsked: 0, restartAsked: null },
  controls: {
    ReportNow: Fake.control(ComputerState, Schema.Struct({}), (_, state) =>
      Effect.flatMap(SubscriptionRef.get(state), (now) =>
        now.socket === null
          ? Effect.fail(notAnswering)
          : SubscriptionRef.set(state, {
              ...now,
              reportsAsked: now.reportsAsked + 1,
            }),
      ),
    ),
    Restart: Fake.control(
      ComputerState,
      Schema.Struct({ plugin: Schema.String }),
      ({ plugin }, state) =>
        Effect.flatMap(SubscriptionRef.get(state), (now) =>
          now.socket === null
            ? Effect.fail(notAnswering)
            : Object.hasOwn(now.statuses, plugin)
              ? SubscriptionRef.set(state, { ...now, restartAsked: plugin })
              : Effect.fail(`This Computer runs no Plugin ${plugin}`),
        ),
    ),
  },
  layer: (state) =>
    Layer.succeed(
      Computer,
      Computer.of({
        answer: (socket, answers) =>
          Effect.gen(function* () {
            yield* Effect.acquireRelease(
              SubscriptionRef.update(state, (now) => ({ ...now, socket })),
              () =>
                SubscriptionRef.update(state, (now) => ({
                  ...now,
                  socket: null,
                  statuses: {},
                })),
            );
            yield* answers.statuses.pipe(
              Stream.runForEach((statuses) =>
                SubscriptionRef.update(state, (now) => ({ ...now, statuses })),
              ),
              Effect.forkScoped,
            );
            const asked = (yield* SubscriptionRef.get(state)).reportsAsked;
            yield* SubscriptionRef.changes(state).pipe(
              Stream.map((now) => now.reportsAsked),
              Stream.filter((count) => count !== asked),
              Stream.changes,
              Stream.runForEach(() => answers.reportNow),
              Effect.forkScoped,
            );
            yield* SubscriptionRef.changes(state).pipe(
              Stream.map((now) => now.restartAsked),
              Stream.changes,
              Stream.filter((plugin) => plugin !== null),
              Stream.runForEach((plugin) =>
                Effect.andThen(
                  Effect.ignore(answers.restart(plugin)),
                  SubscriptionRef.update(state, (now) => ({
                    ...now,
                    restartAsked: null,
                  })),
                ),
              ),
              Effect.forkScoped,
            );
          }),
      }),
    ),
});

export type ComputerState = typeof ComputerState.Type;
