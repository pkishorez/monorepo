import { Context, Data } from 'effect';
import type { Effect, Stream } from 'effect';
import type { Image } from '@kestack/ai-toolkit/agent';
import type {
  AgentRecord as Said,
  Message,
} from '@kestack/ai-toolkit/projection';
import type {
  AgentRecord,
  ChatRecord,
  MemoryRecord,
  MessageRecord,
  ScheduleRecord,
} from '../../../db/index.ts';

export class NotKept extends Data.TaggedError('NotKept')<{
  readonly message: string;
}> {}

type Kept = Effect.Effect<void, NotKept>;

type Rows<A> = Effect.Effect<ReadonlyArray<A>, NotKept>;

export class AssistantData extends Context.Service<
  AssistantData,
  {
    readonly agents: Rows<AgentRecord>;
    readonly keepAgent: (agent: AgentRecord) => Kept;
    readonly chats: Rows<ChatRecord>;
    readonly keepChat: (chat: ChatRecord) => Kept;
    readonly forgetChat: (chatId: string) => Kept;
    readonly forgetMessages: (chatId: string) => Kept;
    readonly schedules: Rows<ScheduleRecord>;
    readonly keepSchedule: (schedule: ScheduleRecord) => Kept;
    readonly forgetSchedule: (scheduleId: string) => Kept;
    readonly memories: Rows<MemoryRecord>;
    readonly keepMemory: (memory: MemoryRecord) => Kept;
    readonly forgetMemory: (memoryId: string) => Kept;
    readonly say: (chatId: string, said: Said, asked: Asked | null) => Kept;
    readonly isSaid: (
      chatId: string,
      promptId: string,
    ) => Effect.Effect<boolean, NotKept>;
    readonly messages: (
      chatId: string,
      after: string | null,
    ) => Stream.Stream<ReadonlyArray<MessageSaid>, NotKept>;
    readonly picture: (
      chatId: string,
      reference: string,
    ) => Effect.Effect<Image | null, NotKept>;
  }
>()('Server/service/AssistantData') {}

export type Asked = Pick<MessageRecord, 'due' | 'files'> & {
  readonly promptId: string;
  readonly text: string;
};

export interface MessageSaid extends Pick<
  MessageRecord,
  'promptId' | 'due' | 'files'
> {
  readonly message: Message;
}

export type { AgentRecord, ChatRecord, MemoryRecord, Said, ScheduleRecord };
