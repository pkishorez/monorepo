import { Effect, Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Plugin } from '@kestack/connect-plugin';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

export const PROMPT_MAX = 20_000;

export const TITLE_MAX = 200;

export const Prompt = Schema.Trim.check(
  Schema.isMinLength(1),
  Schema.isMaxLength(PROMPT_MAX),
);

export const Title = Schema.Trim.check(
  Schema.isMinLength(1),
  Schema.isMaxLength(TITLE_MAX),
);

export const McpPick = Schema.Struct({
  computer: Schema.String,
  plugin: Schema.String,
  instance: Schema.String,
});

export const Mcp = Schema.Struct({
  computer: Schema.String,
  computerName: Schema.String,
  plugin: Schema.String,
  instance: Schema.String,
  about: Schema.String,
  available: Schema.Boolean,
  why: Schema.NullOr(Schema.String),
});

export const mcpLabel = (mcp: {
  readonly plugin: string;
  readonly instance: string;
}) =>
  mcp.instance === 'default' ? mcp.plugin : `${mcp.plugin}/${mcp.instance}`;

export const WebTools = Schema.Struct({
  search: Schema.Boolean,
  fetch: Schema.Boolean,
});

export const WEB_ON: WebTools = { search: true, fetch: true };

const WebToolsOnWhenMissing = WebTools.pipe(
  Schema.withDecodingDefaultKey(Effect.succeed(WEB_ON)),
);

export const ChatState = Schema.Literals(['idle', 'running', 'failed']);

export const Chat = EntityESchema.make('Chat', 'id', {
  title: Schema.String,
  mcps: Schema.Array(McpPick),
  state: ChatState,
  problem: Schema.NullOr(Schema.String),
  createdAt: Schema.Finite,
  lastActivity: Schema.Finite,
})
  .evolve('v2', { web: WebTools }, (v1) => ({ ...v1, web: WEB_ON }))
  .build();

export const TextPart = Schema.Struct({
  _tag: Schema.Literal('Text'),
  text: Schema.String,
});

export const ToolPart = Schema.Struct({
  _tag: Schema.Literal('Tool'),
  id: Schema.String,
  computer: Schema.String,
  plugin: Schema.String,
  instance: Schema.String,
  tool: Schema.String,
  input: Schema.String,
  output: Schema.NullOr(Schema.String),
  failed: Schema.Boolean,
});

export const Part = Schema.Union([TextPart, ToolPart]);

export const MessageState = Schema.Literals([
  'streaming',
  'done',
  'failed',
  'cancelled',
]);

export const Message = EntityESchema.make('Message', 'id', {
  chat: Schema.String,
  role: Schema.Literals(['user', 'assistant']),
  parts: Schema.Array(Part),
  state: MessageState,
  createdAt: Schema.Finite,
}).build();

export class ChatNotFound extends Schema.TaggedError<ChatNotFound>()(
  'ChatNotFound',
  { chat: Schema.String },
) {}

export class ChatBusy extends Schema.TaggedError<ChatBusy>()('ChatBusy', {
  chat: Schema.String,
}) {}

const Id = Schema.NonEmptyString;

export const BotApi = RpcGroup.make(
  Rpc.make('Mcps', { success: Schema.Array(Mcp), stream: true }),
  Rpc.make('Chats', {
    payload: { '>': Schema.NullOr(Chat.entity) },
    success: Schema.Array(Chat.entity),
    stream: true,
  }),
  Rpc.make('Messages', {
    payload: { chat: Id, '>': Schema.NullOr(Message.entity) },
    success: Schema.Array(Message.entity),
    stream: true,
  }),
  Rpc.make('Create', {
    payload: {
      id: Id,
      mcps: Schema.Array(McpPick),
      web: WebToolsOnWhenMissing,
    },
    success: Chat.entity,
  }),
  Rpc.make('Rename', {
    payload: { chat: Id, title: Title },
    success: Chat.entity,
    error: ChatNotFound,
  }),
  Rpc.make('Delete', {
    payload: { chat: Id },
    success: Schema.Void,
    error: ChatNotFound,
  }),
  Rpc.make('Send', {
    payload: { chat: Id, id: Id, text: Prompt },
    success: Message.entity,
    error: Schema.Union([ChatNotFound, ChatBusy]),
  }),
  Rpc.make('SetMcps', {
    payload: { chat: Id, mcps: Schema.Array(McpPick) },
    success: Chat.entity,
    error: ChatNotFound,
  }),
  Rpc.make('SetWeb', {
    payload: { chat: Id, web: WebTools },
    success: Chat.entity,
    error: ChatNotFound,
  }),
  Rpc.make('Cancel', {
    payload: { chat: Id },
    success: Schema.Void,
    error: ChatNotFound,
  }),
);

export const BotPlugin = Plugin.define({
  name: 'bot',
  title: 'Bot',
  about:
    'Chats with Claude Code on one Computer, which may use the MCPs of the Plugins on every Computer you pick for the chat.',
  api: BotApi,
});

export type McpPick = typeof McpPick.Type;
export type Mcp = typeof Mcp.Type;
export type WebTools = typeof WebTools.Type;
export type ChatState = typeof ChatState.Type;
export type Chat = typeof Chat.Type;
export type Part = typeof Part.Type;
export type MessageState = typeof MessageState.Type;
export type Message = typeof Message.Type;
