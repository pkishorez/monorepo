import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import {
  FakeAppRefused,
  FakeAppSchema,
  type FakeApp,
} from '../../../../server/rpc/contract/index.js';
import { DevtoolsServer, ServerUnreachable } from '../contract/index.js';

const State = Schema.Struct({
  answering: Schema.Boolean,
  builds: Schema.Literals(['finish', 'held', 'fail']),
  stops: Schema.Literals(['finish', 'held', 'refuse']),
  running: Schema.Array(FakeAppSchema),
});

const appIn = (folder: string, builtAt: number): FakeApp => {
  const name = folder.split('/').findLast((part) => part !== '') ?? 'app';
  return { id: name, name, folder, url: `/fakes/${name}/`, builtAt };
};

const gone = () =>
  new ServerUnreachable({ message: 'DevTools isn’t running.' });

const builds = (how: typeof State.Type.builds) =>
  Fake.control(State, Schema.Struct({}), (_, state) =>
    SubscriptionRef.update(state, (now) => ({ ...now, builds: how })),
  );

const stops = (how: typeof State.Type.stops) =>
  Fake.control(State, Schema.Struct({}), (_, state) =>
    SubscriptionRef.update(state, (now) => ({ ...now, stops: how })),
  );

export const devtoolsServer = Fake.make({
  name: 'devtoolsServer',
  state: State,
  initial: {
    answering: true,
    builds: 'finish',
    stops: 'finish',
    running: [],
  },
  controls: {
    HoldBuilds: builds('held'),
    FinishBuilds: builds('finish'),
    FailBuilds: builds('fail'),
    HoldStops: stops('held'),
    FinishStops: stops('finish'),
    RefuseStops: stops('refuse'),
    StartElsewhere: Fake.control(
      State,
      Schema.Struct({ folder: Schema.String }),
      ({ folder }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          running: [...now.running, appIn(folder, Date.now())],
        })),
    ),
    StopAnswering: Fake.control(State, Schema.Struct({}), (_, state) =>
      SubscriptionRef.update(state, (now) => ({ ...now, answering: false })),
    ),
  },
  layer: (state) =>
    Layer.succeed(DevtoolsServer)({
      fakeApps: SubscriptionRef.changes(state).pipe(
        Stream.mapEffect((now) =>
          now.answering ? Effect.succeed(now.running) : Effect.fail(gone()),
        ),
        Stream.changes,
      ),
      startFakeApp: (folder) =>
        Stream.concat(
          Stream.succeed({
            _tag: 'Output' as const,
            line: 'transforming 1,204 modules…',
          }),
          Stream.fromEffect(
            Effect.gen(function* () {
              const settled = yield* SubscriptionRef.changes(state).pipe(
                Stream.filter((now) => now.builds !== 'held'),
                Stream.runHead,
                Effect.flatMap(Effect.fromOption),
                Effect.orDie,
              );
              if (settled.builds === 'fail')
                return yield* new FakeAppRefused({
                  message:
                    'The build failed.\nsrc/app.tsx: Could not resolve "./missing"',
                });
              const app = appIn(folder, Date.now());
              yield* SubscriptionRef.update(state, (now) => ({
                ...now,
                running: [
                  ...now.running.filter((one) => one.folder !== folder),
                  app,
                ],
              }));
              return { _tag: 'Started' as const, app, built: true };
            }),
          ),
        ),
      stopFakeApp: (folder) =>
        Effect.gen(function* () {
          const settled = yield* SubscriptionRef.changes(state).pipe(
            Stream.filter((now) => now.stops !== 'held'),
            Stream.runHead,
            Effect.flatMap(Effect.fromOption),
            Effect.orDie,
          );
          if (settled.stops === 'refuse')
            return yield* new FakeAppRefused({
              message: 'Its build could not be deleted.',
            });
          yield* SubscriptionRef.update(state, (now) => ({
            ...now,
            running: now.running.filter((one) => one.folder !== folder),
          }));
        }),
    }),
});
