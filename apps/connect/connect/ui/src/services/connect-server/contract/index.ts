import { Context, Data } from 'effect';
import type { Effect, Stream } from 'effect';
import type { McpSchema } from 'effect/ai';
import type {
  AgentChange,
  AgentKind,
  AgentsSeen,
  AppAbout,
  AppsSeen,
  ChatMessage,
  ChatSeen,
  ChatSettings,
  FolderList,
  FoundFolder,
  LookingFor,
  MemorySeen,
  ScheduleChange,
  ScheduleSeen,
  When,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { Reply } from '@kestack/ai-toolkit/projection';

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

export class AskRefused extends Data.TaggedError('AskRefused')<{
  readonly message: string;
}> {}

type Asked = Effect.Effect<void, AskRefused | ConnectServerUnreachable>;

type AskAgent = (at: Reach, agentId: string) => Asked;

type AskChat = (at: Reach, chatId: string) => Asked;

type AskSchedule = (at: Reach, scheduleId: string) => Asked;

type AskMemory = (at: Reach, memoryId: string) => Asked;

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
      ) => Asked;
      readonly addNew: (
        at: Reach,
        agent: { readonly agentId: string; readonly kind: AgentKind },
      ) => Effect.Effect<
        { readonly agentId: string },
        AskRefused | ConnectServerUnreachable
      >;
      readonly change: (
        at: Reach,
        agentId: string,
        change: AgentChange,
      ) => Asked;
      readonly check: AskAgent;
      readonly signIn: AskAgent;
      readonly giveCode: (at: Reach, agentId: string, code: string) => Asked;
      readonly stopSignIn: AskAgent;
      readonly remove: AskAgent;
      readonly restore: AskAgent;
    };
    readonly chats: {
      readonly watch: (
        at: Reach,
      ) => Stream.Stream<ReadonlyArray<ChatSeen>, ConnectServerUnreachable>;
      readonly messages: (
        at: Reach,
        chatId: string,
        after: string | null,
      ) => Stream.Stream<ReadonlyArray<ChatMessage>, ConnectServerUnreachable>;
      readonly start: (
        at: Reach,
        chat: NewPrompt & {
          readonly agentId: string;
          readonly settings: ChatSettings;
          readonly without: ReadonlyArray<string>;
        },
      ) => Asked;
      readonly send: (at: Reach, prompt: NewPrompt) => Asked;
      readonly stop: AskChat;
      readonly answer: (
        at: Reach,
        chatId: string,
        request: string,
        reply: Reply,
      ) => Asked;
      readonly change: (
        at: Reach,
        chatId: string,
        settings: ChatSettings,
      ) => Asked;
      readonly use: (
        at: Reach,
        chatId: string,
        app: string,
        isOn: boolean,
      ) => Asked;
      readonly decide: (
        at: Reach,
        chatId: string,
        askId: string,
        isYes: boolean,
        when: When | null,
      ) => Asked;
      readonly rename: (at: Reach, chatId: string, title: string) => Asked;
      readonly remove: AskChat;
      readonly restore: AskChat;
    };
    readonly cards: {
      readonly page: (
        at: Reach,
        card: OneCard,
      ) => Effect.Effect<
        { readonly html: string | null },
        AskRefused | ConnectServerUnreachable
      >;
      readonly call: (
        at: Reach,
        card: OneCard,
        args: Readonly<Record<string, unknown>>,
      ) => Effect.Effect<
        McpSchema.CallToolResult,
        AskRefused | ConnectServerUnreachable
      >;
    };
    readonly schedules: {
      readonly watch: (
        at: Reach,
      ) => Stream.Stream<ReadonlyArray<ScheduleSeen>, ConnectServerUnreachable>;
      readonly change: (
        at: Reach,
        scheduleId: string,
        change: ScheduleChange,
      ) => Asked;
      readonly remove: AskSchedule;
      readonly restore: AskSchedule;
    };
    readonly memories: {
      readonly watch: (
        at: Reach,
      ) => Stream.Stream<ReadonlyArray<MemorySeen>, ConnectServerUnreachable>;
      readonly forget: AskMemory;
      readonly restore: AskMemory;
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
      readonly made: (
        at: Reach,
      ) => Effect.Effect<ReadonlyArray<FoundFolder>, ConnectServerUnreachable>;
      readonly create: (
        at: Reach,
        app: AppAbout,
      ) => Effect.Effect<string, AskRefused | ConnectServerUnreachable>;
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

export interface OneCard {
  readonly appId: string;
  readonly tool: string;
}

export interface NewPrompt {
  readonly chatId: string;
  readonly promptId: string;
  readonly text: string;
}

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
