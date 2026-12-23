import { Context, Data } from 'effect';
import type { Effect, Layer } from 'effect';
import type { ReplicaStorage } from '@kestack/replica-toolkit';

export class NotCleared extends Data.TaggedError('NotCleared')<{
  readonly message: string;
}> {}

export class AppStorage extends Context.Service<
  AppStorage,
  {
    readonly storage: (owner: Owner) => Layer.Layer<ReplicaStorage>;
    readonly clear: (owner: Owner) => Effect.Effect<void, NotCleared>;
  }
>()('CloudUi/service/AppStorage') {}

export interface Owner {
  readonly account: string;
  readonly app: string;
}
