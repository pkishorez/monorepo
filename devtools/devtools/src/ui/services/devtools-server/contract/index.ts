import { Context, Data } from 'effect';
import type { Effect, Layer, Stream } from 'effect';
import type {
  KabukiSession,
  KabukiSessionSummary,
} from '@kestack/devtools-kabuki/devtools';
import type {
  FakeApp,
  FakeAppRefused,
  KnownFakeApps,
  StartEvent,
} from '../../../../server/rpc/contract/index.js';

export class ServerUnreachable extends Data.TaggedError('ServerUnreachable')<{
  readonly message: string;
}> {}

export class DevtoolsServer extends Context.Service<
  DevtoolsServer,
  DevtoolsServerShape
>()('App/service/DevtoolsServer') {}

export interface DevtoolsServerShape {
  readonly openTabs: Stream.Stream<
    ReadonlyArray<KabukiSessionSummary>,
    ServerUnreachable
  >;
  readonly session: (name: string) => Layer.Layer<KabukiSession>;
  readonly fakeApps: Stream.Stream<KnownFakeApps, ServerUnreachable>;
  readonly startFakeApp: (
    folder: string,
    how?: { readonly again: boolean },
  ) => Stream.Stream<StartEvent, FakeAppRefused | ServerUnreachable>;
  readonly stopFakeApp: (
    folder: string,
  ) => Effect.Effect<void, FakeAppRefused | ServerUnreachable>;
  readonly forgetFakeApp: (
    folder: string,
  ) => Effect.Effect<void, ServerUnreachable>;
}

export type { FakeApp, KnownFakeApps, StartEvent };
