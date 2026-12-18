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
    success: Schema.Array(FakeAppSchema),
    stream: true,
  }),
  Rpc.make('StartFakeApp', {
    payload: { folder: Schema.String },
    success: StartEventSchema,
    error: FakeAppRefused,
    stream: true,
  }),
  Rpc.make('StopFakeApp', {
    payload: { folder: Schema.String },
    success: FakeAppSchema,
    error: FakeAppRefused,
  }),
);
