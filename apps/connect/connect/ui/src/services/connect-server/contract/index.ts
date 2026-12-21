import { Context, Data } from 'effect';
import type { Effect, Stream } from 'effect';
import type { AppsSeen } from '@kestack/connect-contracts/connect-server/for-connect-ui';

export class ConnectServerUnreachable extends Data.TaggedError(
  'ConnectServerUnreachable',
)<{ readonly message: string }> {}

export class DataNotDeleted extends Data.TaggedError('DataNotDeleted')<{
  readonly message: string;
}> {}

export class ConnectServer extends Context.Service<
  ConnectServer,
  {
    readonly hello: (
      at: Reach,
    ) => Effect.Effect<string, ConnectServerUnreachable>;
    readonly apps: (
      at: Reach,
    ) => Stream.Stream<AppsSeen, ConnectServerUnreachable>;
    readonly checkWithCloud: (
      at: Reach,
    ) => Effect.Effect<void, ConnectServerUnreachable>;
    readonly deleteData: (
      at: Reach,
      id: string,
    ) => Effect.Effect<void, DataNotDeleted | ConnectServerUnreachable>;
  }
>()('App/service/ConnectServer') {}

export interface Reach {
  readonly address: string;
  readonly key: string;
}

export type {
  AppSeen,
  AppsSeen,
  AppStatus,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
