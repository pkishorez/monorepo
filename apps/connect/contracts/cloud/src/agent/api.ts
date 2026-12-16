import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import {
  ApprovalId,
  Attention,
  ChatEventWire,
  ChatId,
  ChatInfo,
  ChatText,
  KeyInfo,
  KeyName,
  ModelChoice,
  Notes,
  PluginName,
  Provider,
  ProviderState,
} from '@kestack/connect-plugin-contract/shared';

export const AGENTS_PATH = '/agents';

export const CHATS_PATH = '/chats';

export const HUB_AGENTS_PATH = '/rpc/agents/';

export const HUB_CHATS_PATH = '/rpc/chats/';

export const TARGET_HEADER = 'connect-target';

export class AgentsRefused extends Schema.TaggedError<AgentsRefused>()(
  'AgentsRefused',
  { why: Schema.String },
) {}

export class ChatNotFound extends Schema.TaggedError<ChatNotFound>()(
  'ChatNotFound',
  { chat: Schema.String },
) {}

export class ChatRefused extends Schema.TaggedError<ChatRefused>()(
  'ChatRefused',
  { why: Schema.String },
) {}

const ChatFailed = Schema.Union([ChatNotFound, ChatRefused]);

const Id = Schema.NonEmptyString.check(Schema.isMaxLength(512));

const SKILL_MAX = 200_000;

export const AgentsApi = RpcGroup.make(
  Rpc.make('Providers', {
    success: Schema.Array(ProviderState),
    error: AgentsRefused,
  }),
  Rpc.make('SetAgent', {
    payload: { provider: Provider, on: Schema.Boolean },
    success: Schema.Void,
    error: AgentsRefused,
  }),
  Rpc.make('Models', {
    success: Schema.Array(ModelChoice),
    error: AgentsRefused,
  }),
  Rpc.make('SetModels', {
    payload: { models: Schema.Array(ModelChoice) },
    success: Schema.Void,
    error: AgentsRefused,
  }),
  Rpc.make('Keys', {
    success: Schema.Array(KeyInfo),
    error: AgentsRefused,
  }),
  Rpc.make('SetKey', {
    payload: {
      name: KeyName,
      value: Schema.Redacted(
        Schema.NonEmptyString.check(Schema.isMaxLength(4096)),
      ),
    },
    success: KeyInfo,
    error: AgentsRefused,
  }),
  Rpc.make('RemoveKey', {
    payload: { name: KeyName },
    success: Schema.Void,
    error: AgentsRefused,
  }),
);

export const OfChat = Schema.Struct({ plugin: PluginName, chat: ChatId });
export type OfChat = typeof OfChat.Type;

const Credential = Schema.String.check(Schema.isMaxLength(4096));

export const ChatStart = Schema.Struct({
  plugin: PluginName,
  target: Id,
  model: ModelChoice,
  text: ChatText,
  skill: Schema.NullOr(Schema.String.check(Schema.isMaxLength(SKILL_MAX))),
  credential: Schema.optionalKey(Credential),
});
export type ChatStart = typeof ChatStart.Type;

export const ChatSend = Schema.Struct({
  ...OfChat.fields,
  text: ChatText,
  model: Schema.optionalKey(ModelChoice),
  credential: Schema.optionalKey(Credential),
});
export type ChatSend = typeof ChatSend.Type;

export const ChatRespond = Schema.Struct({
  ...OfChat.fields,
  approval: ApprovalId,
  approve: Schema.Boolean,
  credential: Schema.optionalKey(Credential),
});
export type ChatRespond = typeof ChatRespond.Type;

export const ChatsApi = RpcGroup.make(
  Rpc.make('Chats', {
    payload: { plugin: PluginName },
    success: Schema.Array(ChatInfo),
    error: ChatRefused,
  }),
  Rpc.make('Start', {
    payload: ChatStart,
    success: ChatEventWire,
    error: ChatFailed,
    stream: true,
  }),
  Rpc.make('Send', {
    payload: ChatSend,
    success: ChatEventWire,
    error: ChatFailed,
    stream: true,
  }),
  Rpc.make('Open', {
    payload: OfChat,
    success: ChatEventWire,
    error: ChatFailed,
    stream: true,
  }),
  Rpc.make('Respond', {
    payload: ChatRespond,
    success: Schema.Void,
    error: ChatFailed,
  }),
  Rpc.make('Cancel', {
    payload: OfChat,
    success: Schema.Void,
    error: ChatFailed,
  }),
  Rpc.make('Notes', {
    payload: { plugin: PluginName },
    success: Notes,
    error: ChatRefused,
  }),
  Rpc.make('Attention', {
    success: Schema.Array(Attention),
    stream: true,
  }),
);
