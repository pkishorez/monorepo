import { Schema } from 'effect';
import { SessionSchema } from '@kestack/ai-toolkit/projection';
import {
  ChatPrompt,
  ChatSeen,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { Actor } from '@kestack/kabuki';
import { AssistantData } from '../../../services/assistant-data/contract/index.ts';

const Id = Schema.String.annotate({ examples: ['todos', 'videos'] });
const Turn = Schema.Finite.annotate({ examples: [1, 2] });
const At = Schema.Finite.annotate({ examples: [1, 5] });
const Title = Schema.String.annotate({ examples: ['My todos'] });
const PromptId = Schema.String.annotate({ examples: ['first', 'second'] });

const Chat = Schema.Struct({
  chatId: Id,
  list: Schema.Literal('all'),
  title: Title,
  agentId: Schema.String,
  startedAt: At,
  saidAt: At,
  removedAt: Schema.NullOr(At),
  prompts: Schema.Array(ChatPrompt),
  begun: Schema.NullOr(ChatPrompt),
  session: Schema.NullOr(SessionSchema),
  problem: Schema.NullOr(Schema.String),
});

const Keeping = Schema.Struct({
  turn: Schema.Finite,
  before: Schema.NullOr(Chat),
});

const Refused = Schema.TaggedStruct('Refused', { why: Schema.String });

const OneChat = { chatId: Schema.String };

const Prompt = { promptId: Schema.String, text: Schema.String };

export const AssistantShape = Actor.define('Assistant', {
  description:
    'The chats on this Computer: what each is called, the agent it stays with, what was asked and not begun yet, and how its agent is doing',
  requires: [AssistantData],
  model: {
    chats: Schema.Array(Chat),
    latest: Schema.Array(Schema.String),
    keeping: Schema.Record(Schema.String, Keeping),
    refused: Schema.Record(Schema.String, Schema.String),
    turn: Schema.Finite,
  },
  state: { Recovering: {}, Ready: {} },
  message: {
    Recovered: { chats: Schema.Array(Chat) },
    StartAsked: { chat: Chat },
    SendAsked: { chatId: Id, prompt: ChatPrompt },
    RenameAsked: { chatId: Id, title: Title },
    RemoveAsked: { chatId: Id, at: At },
    RestoreAsked: { chatId: Id },
    PromptBegun: { chatId: Id, promptId: PromptId },
    SessionChanged: { chatId: Id, session: SessionSchema, at: At },
    ChatBroke: { chatId: Id, why: Schema.String },
    Kept: { chatId: Id, turn: Turn },
    NotKept: { chatId: Id, turn: Turn, why: Schema.String },
  },
  operations: {
    chats: { args: {}, stream: Schema.Array(ChatSeen) },
    start: {
      args: { ...OneChat, agentId: Schema.String, ...Prompt },
      result: Schema.Void,
      error: Refused,
    },
    send: {
      args: { ...OneChat, ...Prompt },
      result: Schema.Void,
      error: Refused,
    },
    settled: { args: OneChat, result: Schema.Void, error: Refused },
    rename: {
      args: { ...OneChat, title: Schema.String },
      result: Schema.Void,
      error: Refused,
    },
    remove: { args: OneChat, result: Schema.Void, error: Refused },
    restore: { args: OneChat, result: Schema.Void, error: Refused },
  },
});

export type Chat = typeof Chat.Type;
