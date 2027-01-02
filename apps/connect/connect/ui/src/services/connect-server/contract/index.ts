import { Context, Data } from 'effect';
import type { Effect, Stream } from 'effect';
import type { McpSchema } from 'effect/ai';
import type {
  AgentsSeen,
  AppAbout,
  AppsSeen,
  ChatLink,
  ChatMessage,
  ChatSeen,
  ChatFile,
  ChatSettings,
  FolderList,
  FoundFolder,
  MemorySeen,
  Provider,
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

export class PartNotNext extends Data.TaggedError('PartNotNext')<{
  readonly arrived: number;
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
      readonly providers: (
        at: Reach,
      ) => Effect.Effect<
        ReadonlyArray<Provider>,
        AskRefused | ConnectServerUnreachable
      >;
      readonly add: (
        at: Reach,
        agent: { readonly agentId: string; readonly provider: string },
      ) => Effect.Effect<
        { readonly agentId: string },
        AskRefused | ConnectServerUnreachable
      >;
      readonly rename: (at: Reach, agentId: string, name: string) => Asked;
      readonly check: AskAgent;
      readonly signIn: AskAgent;
      readonly giveCode: (at: Reach, agentId: string, code: string) => Asked;
      readonly stopSignIn: AskAgent;
      readonly useKey: (at: Reach, agentId: string, key: string) => Asked;
      readonly remove: AskAgent;
      readonly installClaudeCode: (at: Reach) => Asked;
      readonly updateClaudeCode: (at: Reach) => Asked;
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
      readonly links: (
        at: Reach,
        chatId: string,
        of: ReadonlyArray<string>,
      ) => Effect.Effect<
        ReadonlyArray<ChatLink | null>,
        AskRefused | ConnectServerUnreachable
      >;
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
      readonly useApps: (
        at: Reach,
        chatId: string,
        without: ReadonlyArray<string>,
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
    readonly uploads: {
      readonly open: (
        at: Reach,
        file: ChatFile,
      ) => Effect.Effect<number, AskRefused | ConnectServerUnreachable>;
      readonly part: (
        at: Reach,
        part: UploadPart,
      ) => Effect.Effect<
        number,
        AskRefused | PartNotNext | ConnectServerUnreachable
      >;
      readonly remove: (at: Reach, fileId: string) => Asked;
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

export interface UploadPart {
  readonly fileId: string;
  readonly at: number;
  readonly data: Uint8Array<ArrayBuffer>;
}

export interface NewPrompt {
  readonly chatId: string;
  readonly promptId: string;
  readonly text: string;
  readonly files: ReadonlyArray<ChatFile>;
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
  ChatLink,
  FolderList,
  FoundFolder,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
