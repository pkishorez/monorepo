import { Context, Data } from 'effect';
import type { Effect, Stream } from 'effect';
import type {
  FakeApp,
  FakeAppRefused,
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
  readonly fakeApps: Stream.Stream<ReadonlyArray<FakeApp>, ServerUnreachable>;
  readonly startFakeApp: (
    folder: string,
  ) => Stream.Stream<StartEvent, FakeAppRefused | ServerUnreachable>;
  readonly stopFakeApp: (
    folder: string,
  ) => Effect.Effect<void, FakeAppRefused | ServerUnreachable>;
}

export type { FakeApp, StartEvent };
