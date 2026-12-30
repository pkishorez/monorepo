import { Context, Data } from 'effect';
import type { Effect, Stream } from 'effect';
import type { Accounts } from '@kestack/connect-contracts/cloud-ui/for-connect-ui';

export class CloudUiFailed extends Data.TaggedError('CloudUiFailed')<{
  readonly message: string;
}> {}

export class CloudUi extends Context.Service<
  CloudUi,
  {
    readonly release: {
      readonly get: Effect.Effect<
        { readonly serverSha256: string },
        CloudUiFailed
      >;
      readonly check: Effect.Effect<void, CloudUiFailed>;
    };
    readonly ready: Effect.Effect<void>;
    readonly cloud: {
      readonly ask: (body: string) => Effect.Effect<string, CloudUiFailed>;
    };
    readonly accounts: {
      readonly watch: Stream.Stream<Accounts, CloudUiFailed>;
      readonly add: Effect.Effect<void, CloudUiFailed>;
      readonly switchTo: (id: string) => Effect.Effect<void, CloudUiFailed>;
      readonly signOut: Effect.Effect<void, CloudUiFailed>;
      readonly signOutAll: Effect.Effect<void, CloudUiFailed>;
    };
  }
>()('ConnectUi/service/CloudUi') {}
