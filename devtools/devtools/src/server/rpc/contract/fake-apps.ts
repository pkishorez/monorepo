import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';

import { ProjectSchema } from './projects.js';

export const FakeAppSchema = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  folder: Schema.String,
  url: Schema.String,
  builtAt: Schema.Number,
}).annotate({
  title: 'Fake App',
  description:
    'An app running in fake mode: the folder it was built from, and the URL DevTools serves that build at.',
});
export type FakeApp = typeof FakeAppSchema.Type;

export const WhereSchema = Schema.Struct({
  found: Schema.Boolean,
  repository: Schema.NullOr(Schema.String),
  repo: Schema.NullOr(Schema.String),
  worktree: Schema.NullOr(Schema.String),
  branch: Schema.NullOr(Schema.String),
  path: Schema.String,
}).annotate({
  title: 'Where',
  description:
    'Where an app’s folder is: whether it is still there; in git, the folder of the main checkout and its name, the worktree when not the main one, the branch and the path inside; else the folder, shortened.',
});
export type Where = typeof WhereSchema.Type;

export const KeptFakeAppSchema = Schema.Struct({
  id: Schema.String,
  folder: Schema.String,
  name: Schema.String,
  where: WhereSchema,
}).annotate({
  title: 'Kept Fake App',
  description:
    'An app DevTools keeps until it is Removed: its folder, and the id its build is served at, which never changes.',
});
export type KeptFakeApp = typeof KeptFakeAppSchema.Type;

export const KnownFakeAppsSchema = Schema.Struct({
  running: Schema.Array(FakeAppSchema),
  kept: Schema.Array(KeptFakeAppSchema),
  projects: Schema.Array(ProjectSchema),
}).annotate({
  title: 'Known Fake Apps',
  description:
    'The apps DevTools keeps, the latest built first, those of them it serves a build of now, and the Projects it keeps.',
});
export type KnownFakeApps = typeof KnownFakeAppsSchema.Type;

export const StartEventSchema = Schema.TaggedUnion({
  Output: { line: Schema.String },
  Started: { app: FakeAppSchema, built: Schema.Boolean },
}).annotate({
  title: 'Start Event',
  description:
    'What happens as a Fake App starts: a line its build wrote, then the app running; built is false when it already was.',
});
export type StartEvent = typeof StartEventSchema.Type;

export class FakeAppRefused extends Schema.TaggedError<FakeAppRefused>(
  'FakeAppRefused',
)('FakeAppRefused', { message: Schema.String }) {}

export const FakeAppsRpc = RpcGroup.make(
  Rpc.make('WatchFakeApps', {
    success: KnownFakeAppsSchema,
    stream: true,
  }),
  Rpc.make('StartFakeApp', {
    payload: {
      folder: Schema.String,
      again: Schema.optionalKey(Schema.Boolean),
    },
    success: StartEventSchema,
    error: FakeAppRefused,
    stream: true,
  }),
  Rpc.make('AddFakeApp', {
    payload: { folder: Schema.String },
    success: KeptFakeAppSchema,
    error: FakeAppRefused,
  }),
  Rpc.make('RemoveFakeApp', {
    payload: { id: Schema.String },
  }),
);
