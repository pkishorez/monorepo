import { Context, Data } from 'effect';
import type { Effect, Stream } from 'effect';
import type {
  AgentChange,
  AgentsSeen,
  AppsSeen,
  FolderList,
  LookingFor,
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

export class AgentRefused extends Data.TaggedError('AgentRefused')<{
  readonly message: string;
}> {}

type AskAgent = (
  at: Reach,
  agentId: string,
) => Effect.Effect<void, AgentRefused | ConnectServerUnreachable>;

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
    readonly agents: {
      readonly watch: (
        at: Reach,
      ) => Stream.Stream<AgentsSeen, ConnectServerUnreachable>;
      readonly add: (
        at: Reach,
        agent: {
          readonly agentId: string;
          readonly name: string;
          readonly home: string;
        },
      ) => Effect.Effect<void, AgentRefused | ConnectServerUnreachable>;
      readonly change: (
        at: Reach,
        agentId: string,
        change: AgentChange,
      ) => Effect.Effect<void, AgentRefused | ConnectServerUnreachable>;
      readonly check: AskAgent;
      readonly remove: AskAgent;
      readonly restore: AskAgent;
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
        lookingFor: LookingFor,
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
  LookingFor,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
