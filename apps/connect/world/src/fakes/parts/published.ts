import { Clock, Context, Effect, Layer, Schema, SubscriptionRef } from 'effect';
import * as todos from '@kestack/connect-app-todos';
import {
  memoryBucket,
  publish,
  releaseBuilt,
  writeLatest,
} from '@kestack/connect-cloud-server';
import type { Bucket, Built } from '@kestack/connect-cloud-server';
import { Fake } from '@kestack/kabuki/fake';

export class Published extends Context.Service<
  Published,
  {
    readonly bucket: Bucket;
    readonly isBroken: (code: string) => Effect.Effect<boolean>;
  }
>()('ConnectWorld/Published') {}

const Builds = Schema.Struct({
  connect: Schema.Int,
  isConnectBroken: Schema.Boolean,
  todos: Schema.Int,
  notes: Schema.Int,
  releasedAt: Schema.Finite,
});

type Builds = typeof Builds.Type;

const State = Schema.Struct({ releases: Schema.Array(Builds) });

const FIRST: Builds = {
  connect: 1,
  isConnectBroken: false,
  todos: 1,
  notes: 1,
  releasedAt: Date.UTC(2026, 0, 5, 12),
};

const notesManifest: typeof todos.manifest = {
  ...todos.manifest,
  id: 'notes',
  name: 'Notes',
  icon: 'notebook',
  description: 'Tries everything Connect offers an App',
};

const builtApp = (manifest: typeof todos.manifest, build: number) => ({
  ...manifest,
  server: `${manifest.name} ${build}, on a Computer`,
  ui: `${manifest.name} ${build}, in the page`,
});

const builtRelease = (builds: Builds): Built => ({
  connect: {
    number: todos.manifest.connect,
    launcher: 1,
    server: `Connect ${builds.connect}, on a Computer`,
    ui: `Connect ${builds.connect}, in the page`,
  },
  apps: [
    builtApp(todos.manifest, builds.todos),
    builtApp(notesManifest, builds.notes),
  ],
});

const bucketWith = ({ releases }: typeof State.Type) =>
  Effect.gen(function* () {
    let now = 0;
    const bucket = memoryBucket(() => new Date(now));
    for (const builds of releases) {
      now = builds.releasedAt;
      yield* writeLatest(bucket, yield* publish(bucket, builtRelease(builds)));
    }
    return bucket;
  });

const brokenUi = (builds: Builds) =>
  Effect.map(
    releaseBuilt(builtRelease(builds)),
    ({ release }) => release.connect.ui,
  );

const publishes = (next: (newest: Builds) => Partial<Builds>, what: string) =>
  Fake.control(
    State,
    Schema.Struct({}).annotate({ description: `Publishes ${what}.` }),
    (_, state) =>
      Effect.flatMap(Clock.currentTimeMillis, (releasedAt) =>
        SubscriptionRef.update(state, ({ releases }) => {
          const newest = releases.at(-1) ?? FIRST;
          return {
            releases: [...releases, { ...newest, ...next(newest), releasedAt }],
          };
        }),
      ),
  );

const nextConnect =
  (isConnectBroken: boolean) =>
  ({ connect }: Builds) => ({ connect: connect + 1, isConnectBroken });

export const published = Fake.make({
  name: 'published',
  state: State,
  initial: { releases: [FIRST] },
  controls: {
    PublishConnect: publishes(nextConnect(false), 'Connect, built again'),
    PublishBrokenConnect: publishes(
      nextConnect(true),
      'a Connect whose screens cannot open',
    ),
    PublishTodos: publishes(
      ({ todos }) => ({ todos: todos + 1 }),
      'Todos, built again',
    ),
    PublishNotes: publishes(
      ({ notes }) => ({ notes: notes + 1 }),
      'Notes, built again',
    ),
  },
  layer: (state) =>
    Layer.succeed(Published)({
      bucket: {
        get: (key) =>
          Effect.runPromise(
            Effect.flatMap(SubscriptionRef.get(state), bucketWith),
          ).then((bucket) => bucket.get(key)),
        head: (key) =>
          Effect.runPromise(
            Effect.flatMap(SubscriptionRef.get(state), bucketWith),
          ).then((bucket) => bucket.head(key)),
      },
      isBroken: (code) =>
        Effect.flatMap(SubscriptionRef.get(state), ({ releases }) =>
          Effect.map(
            Effect.forEach(
              releases.filter(({ isConnectBroken }) => isConnectBroken),
              brokenUi,
            ),
            (hashes) => hashes.some((hash) => code.includes(hash)),
          ),
        ),
    }),
});
