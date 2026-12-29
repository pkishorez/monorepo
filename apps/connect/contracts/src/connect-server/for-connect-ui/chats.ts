import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { MessageSchema, ReplySchema } from '@kestack/ai-toolkit/projection';
import { Refused } from './refused.ts';

export const ChatPrompt = Schema.Struct({
  promptId: Schema.String,
  text: Schema.String,
  at: Schema.Finite,
});

export const ChatStatus = Schema.Literals(['Resting', 'Working', 'Waiting']);

export const ChatAsk = Schema.Struct({
  askId: Schema.String,
  app: Schema.String,
  computer: Schema.NullOr(Schema.String),
  question: Schema.NullOr(Schema.String),
});

export const ChatSeen = Schema.Struct({
  chatId: Schema.String,
  title: Schema.String,
  agentId: Schema.String,
  saidAt: Schema.Finite,
  status: ChatStatus,
  problem: Schema.NullOr(Schema.String),
  prompts: Schema.Array(ChatPrompt),
  without: Schema.Array(Schema.String),
  asks: Schema.Array(ChatAsk),
});

export const ChatMessage = Schema.Struct({
  id: Schema.String,
  chatId: Schema.String,
  message: MessageSchema,
});

const OneChat = { chatId: Schema.String };

const Prompt = { promptId: Schema.String, text: Schema.String };

export const ChatsCalls = RpcGroup.make(
  Rpc.make('Watch', {
    success: Schema.Array(ChatSeen),
    error: Refused,
    stream: true,
  }),
  Rpc.make('Messages', {
    payload: { ...OneChat, after: Schema.NullOr(Schema.String) },
    success: Schema.Array(ChatMessage),
    error: Refused,
    stream: true,
  }),
  Rpc.make('Start', {
    payload: {
      ...OneChat,
      agentId: Schema.String,
      without: Schema.Array(Schema.String),
      ...Prompt,
    },
    error: Refused,
  }),
  Rpc.make('Send', { payload: { ...OneChat, ...Prompt }, error: Refused }),
  Rpc.make('Stop', { payload: OneChat, error: Refused }),
  Rpc.make('Answer', {
    payload: { ...OneChat, request: Schema.String, reply: ReplySchema },
    error: Refused,
  }),
  Rpc.make('Use', {
    payload: { ...OneChat, app: Schema.String, isOn: Schema.Boolean },
    error: Refused,
  }),
  Rpc.make('Decide', {
    payload: { ...OneChat, askId: Schema.String, isYes: Schema.Boolean },
    error: Refused,
  }),
  Rpc.make('Rename', {
    payload: { ...OneChat, title: Schema.String },
    error: Refused,
  }),
  Rpc.make('Remove', { payload: OneChat, error: Refused }),
  Rpc.make('Restore', { payload: OneChat, error: Refused }),
).prefix('Chats.');

export type ChatAsk = typeof ChatAsk.Type;
export type ChatPrompt = typeof ChatPrompt.Type;
export type ChatStatus = typeof ChatStatus.Type;
export type ChatSeen = typeof ChatSeen.Type;
export type ChatMessage = typeof ChatMessage.Type;
