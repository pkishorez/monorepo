import { Schema } from 'effect';
import { openUnion } from '@kestack/std-toolkit/eschema';
import { PluginName } from './names.js';
import { ModelChoice } from './agent.js';

export const Risk = Schema.Literals(['safe', 'warning', 'danger']);
export type Risk = typeof Risk.Type;

export const HeldRisk = Schema.Literals(['warning', 'danger']);
export type HeldRisk = typeof HeldRisk.Type;

export const isHeld = (risk: Risk): risk is HeldRisk => risk !== 'safe';

export const RISK_META = 'connect/risk';

export interface ToolHints {
  readonly readOnlyHint?: boolean | undefined;
  readonly destructiveHint?: boolean | undefined;
}

export const riskOfHints = (hints: ToolHints | undefined): Risk =>
  hints?.destructiveHint === true
    ? 'danger'
    : hints?.readOnlyHint === true
      ? 'safe'
      : 'warning';

const Id = Schema.NonEmptyString.check(Schema.isMaxLength(512));

export const ChatId = Schema.String.check(
  Schema.isPattern(/^[A-Za-z0-9_-]{1,64}$/),
);
export type ChatId = typeof ChatId.Type;

export const ApprovalId = Schema.String.check(
  Schema.isPattern(/^[A-Za-z0-9_-]{1,64}$/),
);
export type ApprovalId = typeof ApprovalId.Type;

export const ChatText = Schema.String.check(Schema.isMaxLength(100_000));

export const ChatStatus = Schema.Literals([
  'running',
  'waiting',
  'done',
  'failed',
]);
export type ChatStatus = typeof ChatStatus.Type;

export const Tokens = Schema.Struct({
  input: Schema.Finite,
  output: Schema.Finite,
});
export type Tokens = typeof Tokens.Type;

export const ChatInfo = Schema.Struct({
  id: ChatId,
  plugin: PluginName,
  computer: Id,
  target: Id,
  model: ModelChoice,
  title: Schema.NullOr(Schema.String),
  status: ChatStatus,
  startedAt: Schema.Finite,
  updatedAt: Schema.Finite,
  tokens: Tokens,
});
export type ChatInfo = typeof ChatInfo.Type;

export const ToolInput = Schema.Record(Schema.String, Schema.Json);
export type ToolInput = typeof ToolInput.Type;

export const ChatEvent = Schema.Union([
  Schema.TaggedStruct('Started', {
    chat: ChatId,
    computer: Id,
    target: Id,
    model: ModelChoice,
    at: Schema.Finite,
  }),
  Schema.TaggedStruct('Prompted', {
    text: ChatText,
    at: Schema.Finite,
  }),
  Schema.TaggedStruct('Text', {
    block: Schema.String,
    channel: Schema.Literals(['text', 'reasoning']),
    offset: Schema.Finite,
    text: Schema.String,
    at: Schema.Finite,
  }),
  Schema.TaggedStruct('ToolUse', {
    call: Schema.String,
    title: Schema.String,
    action: Schema.NullOr(Schema.String),
    state: Schema.Literals(['running', 'done', 'failed']),
    at: Schema.Finite,
  }),
  Schema.TaggedStruct('Noted', {
    text: Schema.String,
    at: Schema.Finite,
  }),
  Schema.TaggedStruct('ApprovalHeld', {
    approval: ApprovalId,
    call: Schema.String,
    action: Schema.String,
    input: ToolInput,
    risk: HeldRisk,
    at: Schema.Finite,
  }),
  Schema.TaggedStruct('ApprovalAnswered', {
    approval: ApprovalId,
    approved: Schema.Boolean,
    at: Schema.Finite,
  }),
  Schema.TaggedStruct('Ended', {
    outcome: Schema.Literals(['completed', 'waiting', 'cancelled']),
    tokens: Schema.optionalKey(Tokens),
    at: Schema.Finite,
  }),
  Schema.TaggedStruct('Failed', {
    why: Schema.String,
    at: Schema.Finite,
  }),
]);
export type ChatEvent = typeof ChatEvent.Type;

export const ChatEventWire = Schema.Union([
  ...ChatEvent.members,
  Schema.Struct({ _tag: Schema.String }),
]).annotate(openUnion);
export type ChatEventWire = typeof ChatEventWire.Type;

export const isChatEvent = Schema.is(ChatEvent);

export const AttentionWhy = Schema.Literals(['waiting', 'ended']);
export type AttentionWhy = typeof AttentionWhy.Type;

export const Attention = Schema.Struct({
  plugin: PluginName,
  computer: Id,
  chat: ChatId,
  why: AttentionWhy,
  at: Schema.Finite,
});
export type Attention = typeof Attention.Type;

export const ChoicesComputer = Schema.Struct({
  id: Id,
  name: Schema.String,
  online: Schema.Boolean,
  tooOld: Schema.Boolean,
  models: Schema.Array(ModelChoice),
});
export type ChoicesComputer = typeof ChoicesComputer.Type;

export const Notes = Schema.Struct({
  skill: Schema.NullOr(Schema.String),
  learnings: Schema.String,
});
export type Notes = typeof Notes.Type;

export const SKILL_FILE = 'skill.md';

export const LEARNINGS_FILE = 'learnings.md';

export const CHAT_QUERY = 'chat';

export const chatLink = (computer: string, chat: ChatId) =>
  `${computer}:${chat}`;

export const readChatLink = (
  link: string,
): { readonly computer: string; readonly chat: ChatId } | null => {
  const at = link.lastIndexOf(':');
  if (at <= 0) return null;
  const chat = link.slice(at + 1);
  return Schema.is(ChatId)(chat) ? { computer: link.slice(0, at), chat } : null;
};
