import { Effect, Layer, Schema, Stream } from 'effect';
import { Replica, Sync } from '@kestack/replica-toolkit';
import {
  Computer,
  Releases,
} from '@kestack/connect-contracts/cloud-server/for-cloud-ui';
import { Cloud } from '../services/cloud/contract/index.ts';
import { ConnectServer } from '../services/connect-server/contract/index.ts';

const AppStatus = Schema.Union([
  Schema.TaggedStruct('Downloading', {}),
  Schema.TaggedStruct('Starting', {}),
  Schema.TaggedStruct('Running', { key: Schema.String }),
  Schema.TaggedStruct('Updating', { to: Schema.String, key: Schema.String }),
  Schema.TaggedStruct('Crashed', { why: Schema.String }),
  Schema.TaggedStruct('Outdated', { why: Schema.String }),
]);

const AppsSeen = Schema.Struct({
  apps: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      version: Schema.String,
      status: AppStatus,
    }),
  ),
  leftBehind: Schema.Array(Schema.String),
});

const Reach = Schema.Struct({ address: Schema.String, key: Schema.String });

const READ_CLOUD_EVERY = '5 seconds';

export const KnownComputers = Replica.single('computers', {
  schema: Schema.Struct({ computers: Schema.Array(Computer) }),
  persist: false,
  pollEvery: READ_CLOUD_EVERY,
  fetch: () =>
    Effect.flatMap(Cloud, ({ computers }) =>
      Effect.map(computers, (computers) => ({ computers })),
    ),
});

export const Hello = Replica.single('hello', {
  args: Reach,
  schema: Schema.Struct({ said: Schema.String }),
  persist: false,
  pollEvery: '30 seconds',
  fetch: (at) =>
    Effect.flatMap(ConnectServer, ({ hello }) =>
      Effect.map(hello(at), (said) => ({ said })),
    ),
});

export const KnownReleases = Replica.single('releases', {
  schema: Releases,
  persist: false,
  pollEvery: READ_CLOUD_EVERY,
  fetch: () => Effect.flatMap(Cloud, ({ releases }) => releases),
});

export const ComputerApps = Replica.single('computer-apps', {
  args: Reach,
  schema: AppsSeen,
  persist: false,
  sync: (at) =>
    Sync.snapshot({
      subscribe: () =>
        Stream.unwrap(
          Effect.map(ConnectServer, ({ apps }) =>
            Stream.map(apps(at), (seen) => [seen]),
          ),
        ),
    }),
});

const NotDone = Schema.Struct({ message: Schema.String });

const tellConnect = (at: ReadonlyArray<typeof Reach.Type>) =>
  Effect.flatMap(ConnectServer, ({ checkWithCloud }) =>
    Effect.forEach(at, (reach) => Effect.ignore(checkWithCloud(reach)), {
      concurrency: 'unbounded',
      discard: true,
    }),
  );

export const SetApp = Replica.mutation('SetApp', {
  requires: { known: KnownComputers },
  args: Schema.Struct({
    computerId: Schema.String,
    app: Schema.String,
    on: Schema.Boolean,
    tell: Schema.Array(Reach),
  }),
  error: NotDone,
  optimistic: ({ computerId, app, on }, { known }) => {
    known.at({}).update((now) => {
      now.computers = now.computers.map((computer) => {
        if (computer.computerId !== computerId) return computer;
        const others = computer.apps.filter((id) => id !== app);
        return { ...computer, apps: on ? [...others, app] : others };
      });
    });
  },
  run: ({ tell, ...which }) =>
    Effect.gen(function* () {
      yield* (yield* Cloud).setApp(which);
      yield* tellConnect(tell);
    }).pipe(Effect.mapError(({ message }) => ({ message }))),
});

export const UpdateEverything = Replica.mutation('UpdateEverything', {
  requires: { releases: KnownReleases },
  args: Schema.Struct({ tell: Schema.Array(Reach) }),
  error: NotDone,
  optimistic: (_, { releases }) => {
    releases.at({}).update((now) => {
      now.yours = now.latest;
    });
  },
  run: ({ tell }) =>
    Effect.gen(function* () {
      yield* (yield* Cloud).update;
      yield* tellConnect(tell);
    }).pipe(Effect.mapError(({ message }) => ({ message }))),
});

export const ChangeComputer = Replica.mutation('ChangeComputer', {
  requires: { known: KnownComputers },
  args: Schema.Struct({
    computerId: Schema.String,
    to: Schema.Literals(['Running', 'Stopped', 'Removed']),
    tell: Schema.Array(Reach),
  }),
  error: NotDone,
  optimistic: ({ computerId, to }, { known }) => {
    known.at({}).update((now) => {
      now.computers = now.computers.flatMap((computer) => {
        if (computer.computerId !== computerId) return [computer];
        switch (to) {
          case 'Running':
            return [
              {
                ...computer,
                status: { _tag: 'Offline' as const, why: 'Starting…' },
              },
            ];
          case 'Stopped':
            return [{ ...computer, status: { _tag: 'Stopped' as const } }];
          case 'Removed':
            return [];
        }
      });
    });
  },
  run: ({ computerId, to, tell }) =>
    Effect.gen(function* () {
      const cloud = yield* Cloud;
      const change = {
        Running: cloud.startComputer,
        Stopped: cloud.stopComputer,
        Removed: cloud.removeComputer,
      }[to];
      yield* change(computerId);
      yield* tellConnect(tell);
    }).pipe(Effect.mapError(({ message }) => ({ message }))),
});

export const replicaLayer = Layer.mergeAll(
  KnownComputers.layer,
  Hello.layer,
  KnownReleases.layer,
  ComputerApps.layer,
);

export type AppsSeen = typeof AppsSeen.Type;
export type AppStatus = typeof AppStatus.Type;
export type { Computer, Releases };
