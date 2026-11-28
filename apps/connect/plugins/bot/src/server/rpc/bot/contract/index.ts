import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

export const PROMPT_MAX = 20_000;

export const Prompt = Schema.Trim.check(
  Schema.isMinLength(1),
  Schema.isMaxLength(PROMPT_MAX),
);

export const McpPick = Schema.Struct({
  computer: Schema.String,
  plugin: Schema.String,
});

export const Mcp = Schema.Struct({
  computer: Schema.String,
  computerName: Schema.String,
  plugin: Schema.String,
  about: Schema.String,
  available: Schema.Boolean,
  why: Schema.NullOr(Schema.String),
});

export const SessionState = Schema.Literals(['idle', 'running', 'failed']);

export const Session = EntityESchema.make('Session', 'id', {
  title: Schema.String,
  mcps: Schema.Array(McpPick),
  state: SessionState,
  problem: Schema.NullOr(Schema.String),
  createdAt: Schema.Finite,
}).build();

export const Part = Schema.Union([
  Schema.Struct({ _tag: Schema.Literal('Text'), text: Schema.String }),
  Schema.Struct({
    _tag: Schema.Literal('Tool'),
    id: Schema.String,
    computer: Schema.String,
    plugin: Schema.String,
    tool: Schema.String,
    input: Schema.String,
    output: Schema.NullOr(Schema.String),
    failed: Schema.Boolean,
  }),
]);

export const MessageState = Schema.Literals([
  'streaming',
  'done',
  'failed',
  'cancelled',
]);

export const Message = EntityESchema.make('Message', 'id', {
  session: Schema.String,
  role: Schema.Literals(['user', 'assistant']),
  parts: Schema.Array(Part),
  state: MessageState,
  createdAt: Schema.Finite,
}).build();

export class SessionNotFound extends Schema.TaggedError<SessionNotFound>()(
  'SessionNotFound',
  { session: Schema.String },
) {}

export class SessionBusy extends Schema.TaggedError<SessionBusy>()(
  'SessionBusy',
  { session: Schema.String },
) {}

const Id = Schema.NonEmptyString;

export const BotApi = RpcGroup.make(
  Rpc.make('Mcps', { success: Schema.Array(Mcp), stream: true }),
  Rpc.make('Sessions', {
    payload: { '>': Schema.NullOr(Session.entity) },
    success: Schema.Array(Session.entity),
    stream: true,
  }),
  Rpc.make('Messages', {
    payload: { session: Id, '>': Schema.NullOr(Message.entity) },
    success: Schema.Array(Message.entity),
    stream: true,
  }),
  Rpc.make('Create', {
    payload: { id: Id, mcps: Schema.Array(McpPick) },
    success: Session.entity,
  }),
  Rpc.make('Send', {
    payload: { session: Id, id: Id, text: Prompt },
    success: Message.entity,
    error: Schema.Union([SessionNotFound, SessionBusy]),
  }),
  Rpc.make('SetMcps', {
    payload: { session: Id, mcps: Schema.Array(McpPick) },
    success: Session.entity,
    error: SessionNotFound,
  }),
  Rpc.make('Cancel', {
    payload: { session: Id },
    success: Schema.Void,
    error: SessionNotFound,
  }),
);

export type McpPick = typeof McpPick.Type;
export type Mcp = typeof Mcp.Type;
export type SessionState = typeof SessionState.Type;
export type Session = typeof Session.Type;
export type Part = typeof Part.Type;
export type MessageState = typeof MessageState.Type;
export type Message = typeof Message.Type;
