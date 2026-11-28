import { Context, Data, type Effect, type Scope, type Stream } from 'effect';
import type {
  Directory,
  PluginSelf,
} from '../../../server/rpc/host/contract/index.js';

export class HostApiFailed extends Data.TaggedError('HostApiFailed')<{
  readonly message: string;
}> {}

export class Host extends Context.Service<
  Host,
  {
    readonly answer: (
      socket: string,
      answers: HostAnswers,
    ) => Effect.Effect<void, HostApiFailed, Scope.Scope>;
  }
>()('Connect/service/Host') {}

export interface HostAnswers {
  readonly self: Effect.Effect<PluginSelf>;
  readonly directory: Stream.Stream<Directory>;
}
