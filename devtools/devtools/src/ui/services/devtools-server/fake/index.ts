import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { KabukiSessionSummary } from '@kestack/devtools-kabuki/devtools';
import {
  AppShotsSchema,
  FakeAppRefused,
  FakeAppSchema,
  RecentFakeAppSchema,
  ShotsError,
  type FakeApp,
} from '../../../../server/rpc/contract/index.js';
import { DevtoolsServer, ServerUnreachable } from '../contract/index.js';
import { NO_SHOTS, asked, ended, finished, partly } from './pictures.js';
import { shopSession } from './session.js';

const State = Schema.Struct({
  answering: Schema.Boolean,
  builds: Schema.Literals(['finish', 'held', 'fail']),
  stops: Schema.Literals(['finish', 'held', 'refuse']),
  shoots: Schema.Literals(['finish', 'held', 'miss', 'refuse']),
  running: Schema.Array(FakeAppSchema),
  recent: Schema.Array(RecentFakeAppSchema),
  shots: Schema.Record(Schema.String, AppShotsSchema),
  tabs: Schema.Array(KabukiSessionSummary),
});

const appIn = (folder: string, builtAt: number): FakeApp => {
  const name = folder.split('/').findLast((part) => part !== '') ?? 'app';
  return { id: name, name, folder, url: `/fakes/${name}/`, builtAt };
};

const tabOf = (
  name: string,
  app: string,
  url = 'http://localhost:5173/',
): KabukiSessionSummary => ({
  name,
  app,
  environment: new URL(url).host,
  url,
  origin: null,
  connectedAt: Date.now(),
  leftAt: null,
});

const ranLast = (recent: typeof State.Type.recent, folder: string) => [
  { folder, name: appIn(folder, 0).name },
  ...recent.filter((one) => one.folder !== folder),
];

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

const SHOTS = { finish: finished, miss: partly } as const;

const shoots = (how: 'held' | 'finish' | 'miss') =>
  Fake.control(State, Schema.Struct({}), (_, state) =>
    SubscriptionRef.update(state, (now) => ({
      ...now,
      shoots: how,
      shots:
        how === 'held'
          ? now.shots
          : Object.fromEntries(
              Object.entries(now.shots).map(([id, shots]) => [
                id,
                SHOTS[how](shots),
              ]),
            ),
    })),
  );

export const devtoolsServer = Fake.make({
  name: 'devtoolsServer',
  state: State,
  initial: {
    answering: true,
    builds: 'finish',
    stops: 'finish',
    shoots: 'finish',
    running: [],
    recent: [],
    shots: {},
    tabs: [],
  },
  controls: {
    HoldBuilds: builds('held'),
    FinishBuilds: builds('finish'),
    FailBuilds: builds('fail'),
    HoldStops: stops('held'),
    FinishStops: stops('finish'),
    RefuseStops: stops('refuse'),
    HoldShots: shoots('held'),
    FinishShots: shoots('finish'),
    MissShots: shoots('miss'),
    RefuseShots: Fake.control(State, Schema.Struct({}), (_, state) =>
      SubscriptionRef.update(state, (now) => ({
        ...now,
        shoots: 'refuse' as const,
      })),
    ),
    RunBefore: Fake.control(
      State,
      Schema.Struct({ folder: Schema.String }),
      ({ folder }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          recent: ranLast(now.recent, folder),
        })),
    ),
    StopElsewhere: Fake.control(
      State,
      Schema.Struct({ folder: Schema.String }),
      ({ folder }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          running: now.running.filter((one) => one.folder !== folder),
        })),
    ),
    StartElsewhere: Fake.control(
      State,
      Schema.Struct({ folder: Schema.String }),
      ({ folder }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          running: [...now.running, appIn(folder, Date.now())],
          recent: ranLast(now.recent, folder),
        })),
    ),
    OpenTab: Fake.control(
      State,
      Schema.Struct({
        name: Schema.String,
        app: Schema.String,
        url: Schema.optionalKey(Schema.String),
      }),
      ({ name, app, url }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          tabs: [...now.tabs, tabOf(name, app, url)],
        })),
    ),
    LoseTab: Fake.control(
      State,
      Schema.Struct({ name: Schema.String }),
      ({ name }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          tabs: now.tabs.map((tab) =>
            tab.name === name ? { ...tab, leftAt: Date.now() } : tab,
          ),
        })),
    ),
    CloseTab: Fake.control(
      State,
      Schema.Struct({ name: Schema.String }),
      ({ name }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          tabs: now.tabs.filter((tab) => tab.name !== name),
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
          now.answering ? Effect.succeed(now) : Effect.fail(gone()),
        ),
        Stream.changesWith(
          (one, next) =>
            one.running === next.running && one.recent === next.recent,
        ),
        Stream.map(({ running, recent }) => ({ running, recent })),
      ),
      openTabs: SubscriptionRef.changes(state).pipe(
        Stream.mapEffect((now) =>
          now.answering ? Effect.succeed(now.tabs) : Effect.fail(gone()),
        ),
        Stream.changes,
      ),
      session: () => shopSession,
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
                shots: { ...now.shots, [app.id]: NO_SHOTS },
                recent: ranLast(now.recent, folder),
                running: now.running.some((one) => one.folder === folder)
                  ? now.running.map((one) =>
                      one.folder === folder ? app : one,
                    )
                  : [...now.running, app],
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
      forgetFakeApp: (folder) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          recent: now.recent.filter((one) => one.folder !== folder),
        })),
      shots: (id) =>
        SubscriptionRef.changes(state).pipe(
          Stream.mapEffect((now) =>
            now.answering
              ? Effect.succeed(now.shots[id] ?? NO_SHOTS)
              : Effect.fail(gone()),
          ),
          Stream.changes,
        ),
      beginShots: (id, wanted) =>
        Effect.gen(function* () {
          const now = yield* SubscriptionRef.get(state);
          if (!now.answering) return yield* gone();
          if (!now.running.some((one) => one.id === id))
            return yield* new ShotsError({ message: 'The Fake App stopped.' });
          const before = now.shots[id] ?? NO_SHOTS;
          const begun = asked(before, wanted);
          const shots =
            now.shoots === 'refuse'
              ? { ...before, refused: 'Chrome isn’t installed.' }
              : now.shoots === 'held'
                ? begun
                : SHOTS[now.shoots](begun);
          yield* SubscriptionRef.update(state, (all) => ({
            ...all,
            shots: { ...all.shots, [id]: shots },
          }));
        }),
      endShots: (id) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          shots: { ...now.shots, [id]: ended(now.shots[id] ?? NO_SHOTS) },
        })),
    }),
});
