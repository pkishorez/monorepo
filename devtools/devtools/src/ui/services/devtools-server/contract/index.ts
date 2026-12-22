import { Context, Data } from 'effect';
import type { Layer, Stream } from 'effect';
import type {
  KabukiSession,
  KabukiSessionSummary,
} from '@kestack/devtools-kabuki/devtools';

export class ServerUnreachable extends Data.TaggedError('ServerUnreachable')<{
  readonly message: string;
}> {}

export class DevtoolsServer extends Context.Service<
  DevtoolsServer,
  DevtoolsServerShape
>()('App/service/DevtoolsServer') {}

export interface DevtoolsServerShape {
  readonly sessions: Stream.Stream<
    ReadonlyArray<KabukiSessionSummary>,
    ServerUnreachable
  >;
  readonly session: (name: string) => Layer.Layer<KabukiSession>;
}
