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
    readonly apps: {
      readonly watch: (
        at: Reach,
      ) => Stream.Stream<AppsSeen, ConnectServerUnreachable>;
    };
    readonly appData: {
      readonly delete: (
        at: Reach,
        appId: string,
      ) => Effect.Effect<void, DataNotDeleted | ConnectServerUnreachable>;
    };
    readonly cloud: {
      readonly check: (
        at: Reach,
      ) => Effect.Effect<void, ConnectServerUnreachable>;
    };
  }
>()('ConnectUi/service/ConnectServer') {}

export interface Reach {
  readonly address: string;
  readonly key: string;
}

export type {
  AppSeen,
  AppsSeen,
  AppStatus,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
