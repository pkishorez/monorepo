import { Context, Data } from 'effect';
import type { Effect, Stream } from 'effect';
import type { Accounts } from '@kestack/connect-contracts/cloud-ui/for-connect-ui';

export class CloudUiFailed extends Data.TaggedError('CloudUiFailed')<{
  readonly message: string;
}> {}

export class CloudUi extends Context.Service<
  CloudUi,
  {
    readonly connectServer: Effect.Effect<string, CloudUiFailed>;
    readonly askCloud: (body: string) => Effect.Effect<string, CloudUiFailed>;
    readonly accounts: Stream.Stream<Accounts, CloudUiFailed>;
    readonly addAccount: Effect.Effect<void, CloudUiFailed>;
    readonly switchAccount: (id: string) => Effect.Effect<void, CloudUiFailed>;
    readonly signOut: Effect.Effect<void, CloudUiFailed>;
    readonly signOutAll: Effect.Effect<void, CloudUiFailed>;
    readonly checkRelease: Effect.Effect<void, CloudUiFailed>;
  }
>()('ConnectUi/service/CloudUi') {}
