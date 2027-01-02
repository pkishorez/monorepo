import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import {
  MessageSchema,
  QuestionSchema,
  ReplySchema,
} from '@kestack/ai-toolkit/projection';
import { AppAbout } from '../../../connect/app.ts';
import { ChatFile } from './chat-file.ts';
import { ChatLink } from './chat-link.ts';
import { ChatSettings } from './chat-settings.ts';
import { Refused } from './refused.ts';

export const ChatPrompt = Schema.Struct({
  promptId: Schema.String,
  text: Schema.String,
  files: Schema.Array(ChatFile),
  at: Schema.Finite,
});

export const ChatStatus = Schema.Literals(['Resting', 'Working', 'Waiting']);

const AskId = { askId: Schema.String };

export const ChatAsk = Schema.TaggedUnion({
  Question: { ...AskId, question: QuestionSchema },
  Delete: {
    ...AskId,
    app: Schema.String,
    computer: Schema.NullOr(Schema.String),
    question: Schema.String,
  },
  AddApp: {
    ...AskId,
    app: AppAbout,
    folder: Schema.String,
    isNew: Schema.Boolean,
  },
});

export const ChatSeen = Schema.Struct({
  chatId: Schema.String,
  title: Schema.String,
  agentId: Schema.String,
  saidAt: Schema.Finite,
  isArchived: Schema.Boolean,
  status: ChatStatus,
  jobs: Schema.Finite,
  problem: Schema.NullOr(Schema.String),
  prompts: Schema.Array(ChatPrompt),
  settings: ChatSettings,
  without: Schema.Array(Schema.String),
  asks: Schema.Array(ChatAsk),
});

export const ChatMessage = Schema.Struct({
  id: Schema.String,
  chatId: Schema.String,
  promptId: Schema.NullOr(Schema.String),
  files: Schema.Array(ChatFile),
  message: MessageSchema,
});

const OneChat = { chatId: Schema.String };

const Without = { without: Schema.Array(Schema.String) };

const Prompt = {
  promptId: Schema.String,
  text: Schema.String,
  files: Schema.Array(ChatFile),
};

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
  Rpc.make('Links', {
    payload: { ...OneChat, of: Schema.Array(Schema.String) },
    success: Schema.Array(Schema.NullOr(ChatLink)),
    error: Refused,
  }),
  Rpc.make('Start', {
    payload: {
      ...OneChat,
      agentId: Schema.String,
      settings: ChatSettings,
      ...Without,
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
  Rpc.make('Change', {
    payload: { ...OneChat, settings: ChatSettings },
    error: Refused,
  }),
  Rpc.make('UseApps', { payload: { ...OneChat, ...Without }, error: Refused }),
  Rpc.make('Decide', {
    payload: {
      ...OneChat,
      askId: Schema.String,
      isYes: Schema.Boolean,
    },
    error: Refused,
  }),
  Rpc.make('Rename', {
    payload: { ...OneChat, title: Schema.String },
    error: Refused,
  }),
  Rpc.make('Archive', { payload: OneChat, error: Refused }),
  Rpc.make('Unarchive', { payload: OneChat, error: Refused }),
  Rpc.make('Remove', { payload: OneChat, error: Refused }),
  Rpc.make('Restore', { payload: OneChat, error: Refused }),
).prefix('Chats.');

export type ChatAsk = typeof ChatAsk.Type;
export type ChatPrompt = typeof ChatPrompt.Type;
export type ChatStatus = typeof ChatStatus.Type;
export type ChatSeen = typeof ChatSeen.Type;
export type ChatMessage = typeof ChatMessage.Type;
