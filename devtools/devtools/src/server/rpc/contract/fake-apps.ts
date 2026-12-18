import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';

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

export const RecentFakeAppSchema = Schema.Struct({
  folder: Schema.String,
  name: Schema.String,
}).annotate({
  title: 'Recent Fake App',
  description: 'An app that ran in fake mode before, to start again.',
});
export type RecentFakeApp = typeof RecentFakeAppSchema.Type;

export const KnownFakeAppsSchema = Schema.Struct({
  running: Schema.Array(FakeAppSchema),
  recent: Schema.Array(RecentFakeAppSchema),
}).annotate({
  title: 'Known Fake Apps',
  description:
    'The apps running in fake mode, and those that ran, the latest first. One may be in both.',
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
  Rpc.make('StopFakeApp', {
    payload: { folder: Schema.String },
    success: FakeAppSchema,
    error: FakeAppRefused,
  }),
  Rpc.make('ForgetRecentFakeApp', {
    payload: { folder: Schema.String },
  }),
);
