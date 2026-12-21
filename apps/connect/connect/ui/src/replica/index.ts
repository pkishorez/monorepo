import { Effect, Layer, Schema, Stream } from 'effect';
import { Replica, Sync } from '@kestack/replica-toolkit';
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

const Versions = Schema.Record(Schema.String, Schema.String);

const AppManifest = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  icon: Schema.String,
  description: Schema.String,
  version: Schema.String,
  needs: Versions,
  sha256: Versions,
});

const Catalog = Schema.Struct({
  connect: Schema.Array(
    Schema.Struct({ version: Schema.String, provides: Versions }),
  ),
  apps: Schema.Array(
    Schema.Struct({ id: Schema.String, versions: Schema.Array(AppManifest) }),
  ),
});

const ChosenApp = Schema.Struct({
  id: Schema.String,
  version: Schema.String,
  onNewComputers: Schema.Boolean,
  computers: Schema.Array(
    Schema.Struct({ computerId: Schema.String, enabled: Schema.Boolean }),
  ),
});

const Chosen = Schema.Struct({
  connect: Schema.String,
  apps: Schema.Array(ChosenApp),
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

export const KnownComputers = Replica.single('computers', {
  schema: Schema.Struct({ computers: Schema.Array(Computer) }),
  persist: false,
  pollEvery: '5 seconds',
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
  staleTime: '1 minute',
  refetchOnFocus: true,
  fetch: () => Effect.flatMap(Cloud, ({ catalog }) => catalog),
});

export const ChosenApps = Replica.single('chosen', {
  schema: Chosen,
  persist: false,
  pollEvery: '30 seconds',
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
  args: Chosen,
  error: Schema.Struct({ message: Schema.String }),
  optimistic: (next, { chosen }) => {
    chosen.at({}).update((now) => {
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
  commit: (_, next, { chosen }) => {
    chosen.at({}).upsert(next);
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
export type Catalog = typeof Catalog.Type;
export type Chosen = typeof Chosen.Type;
export type ChosenApp = typeof ChosenApp.Type;
export type Computer = typeof Computer.Type;
