import { Effect, Layer, Schema, Stream } from 'effect';
import { Replica, Sync } from '@kestack/replica-toolkit';
import {
  Catalog,
  Choice,
  Chosen,
} from '@kestack/connect-contracts/cloud-server/for-cloud-ui';
import type { ChosenApp } from '@kestack/connect-contracts/cloud-server/for-cloud-ui';
import { Cloud } from '../services/cloud/contract/index.ts';
import { ConnectServer } from '../services/connect-server/contract/index.ts';

const Computer = Schema.Struct({
  computerId: Schema.String,
  name: Schema.String,
  status: Schema.Union([
    Schema.TaggedStruct('Online', {
      address: Schema.String,
      key: Schema.String,
    }),
    Schema.TaggedStruct('Offline', { why: Schema.String }),
  ]),
});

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

export const AppCatalog = Replica.single('catalog', {
  schema: Catalog,
  persist: false,
  pollEvery: READ_CLOUD_EVERY,
  fetch: () => Effect.flatMap(Cloud, ({ catalog }) => catalog),
});

export const ChosenApps = Replica.single('chosen', {
  schema: Chosen,
  persist: false,
  pollEvery: READ_CLOUD_EVERY,
  fetch: () => Effect.flatMap(Cloud, ({ chosen }) => chosen),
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

export const Choose = Replica.mutation('Choose', {
  requires: { chosen: ChosenApps },
  args: Choice,
  error: Schema.Struct({ message: Schema.String }),
  optimistic: (next, { chosen }) => {
    chosen.at({}).update((now) => {
      now.revision = next.basedOn + 1;
      now.connect = next.connect;
      now.apps = next.apps.map((app) => ({
        ...app,
        computers: [...app.computers],
      }));
    });
  },
  run: (next) =>
    Effect.flatMap(Cloud, ({ choose }) => choose(next)).pipe(
      Effect.mapError(({ message }) => ({ message })),
    ),
  commit: (_, { basedOn, connect, apps }, { chosen }) => {
    chosen.at({}).upsert({ revision: basedOn + 1, connect, apps });
  },
});

export const replicaLayer = Layer.mergeAll(
  KnownComputers.layer,
  Hello.layer,
  AppCatalog.layer,
  ChosenApps.layer,
  ComputerApps.layer,
);

export type AppsSeen = typeof AppsSeen.Type;
export type AppStatus = typeof AppStatus.Type;
export type { Catalog, Choice, Chosen, ChosenApp };
export type Computer = typeof Computer.Type;
