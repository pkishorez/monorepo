import { Context, Data } from 'effect';
import type { Effect, Stream } from 'effect';
import type {
  AppsSeen,
  FolderList,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';

export class ConnectServerUnreachable extends Data.TaggedError(
  'ConnectServerUnreachable',
)<{ readonly message: string }> {}

export class DataNotDeleted extends Data.TaggedError('DataNotDeleted')<{
  readonly message: string;
}> {}

export class FolderUnreadable extends Data.TaggedError('FolderUnreadable')<{
  readonly message: string;
}> {}

export class NotBuilding extends Data.TaggedError('NotBuilding')<{
  readonly message: string;
}> {}

type ChangeBuild = (
  at: Reach,
  appId: string,
) => Effect.Effect<void, NotBuilding | ConnectServerUnreachable>;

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
    readonly folders: {
      readonly get: (
        at: Reach,
        path: string | null,
      ) => Effect.Effect<
        FolderList,
        FolderUnreadable | ConnectServerUnreachable
      >;
    };
    readonly localApps: {
      readonly reload: ChangeBuild;
      readonly stop: ChangeBuild;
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
  AppFound,
  AppSeen,
  AppsSeen,
  AppStatus,
  FolderList,
  FoundFolder,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
