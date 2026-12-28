import { Context, Data } from 'effect';
import type { Effect, Stream } from 'effect';
import type {
  AgentRecord as Said,
  Message,
} from '@kestack/ai-toolkit/projection';
import type { AgentRecord, ChatRecord } from '../../../db/index.ts';

export class NotKept extends Data.TaggedError('NotKept')<{
  readonly message: string;
}> {}

export class AssistantData extends Context.Service<
  AssistantData,
  {
    readonly agents: Effect.Effect<ReadonlyArray<AgentRecord>, NotKept>;
    readonly keepAgent: (agent: AgentRecord) => Effect.Effect<void, NotKept>;
    readonly chats: Effect.Effect<ReadonlyArray<ChatRecord>, NotKept>;
    readonly keepChat: (chat: ChatRecord) => Effect.Effect<void, NotKept>;
    readonly forgetChat: (chatId: string) => Effect.Effect<void, NotKept>;
    readonly say: (chatId: string, said: Said) => Effect.Effect<void, NotKept>;
    readonly messages: (
      chatId: string,
      after: string | null,
    ) => Stream.Stream<ReadonlyArray<Message>, NotKept>;
  }
>()('Server/service/AssistantData') {}

export type { AgentRecord, ChatRecord, Said };
