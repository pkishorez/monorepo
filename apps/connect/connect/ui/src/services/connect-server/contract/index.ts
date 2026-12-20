import { Context, Data } from 'effect';
import type { Effect } from 'effect';

export class ConnectServerUnreachable extends Data.TaggedError(
  'ConnectServerUnreachable',
)<{ readonly message: string }> {}

export class ConnectServer extends Context.Service<
  ConnectServer,
  {
    readonly hello: (
      at: Reach,
    ) => Effect.Effect<string, ConnectServerUnreachable>;
  }
>()('App/service/ConnectServer') {}

export interface Reach {
  readonly address: string;
  readonly key: string;
}
