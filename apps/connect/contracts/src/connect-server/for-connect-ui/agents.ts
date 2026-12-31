import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Refused } from './refused.ts';

export const AgentKind = Schema.Literals(['Claude', 'Codex', 'Antigravity']);

export const Effort = Schema.Literals([
  'low',
  'medium',
  'high',
  'xhigh',
  'max',
]);

const AgentModel = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  efforts: Schema.Array(Effort),
  speeds: Schema.Array(
    Schema.Struct({ id: Schema.String, name: Schema.String }),
  ),
  isRecommended: Schema.Boolean,
});

export const AgentStatus = Schema.Union([
  Schema.TaggedStruct('NotInstalled', {}),
  Schema.TaggedStruct('SignedOut', {}),
  Schema.TaggedStruct('Failed', { why: Schema.String }),
  Schema.TaggedStruct('Ready', {
    account: Schema.NullOr(Schema.String),
    plan: Schema.NullOr(Schema.String),
    models: Schema.Array(AgentModel),
  }),
]);

const UsageWindow = Schema.Struct({
  span: Schema.Literals(['now', 'week']),
  about: Schema.NullOr(Schema.String),
  left: Schema.Finite,
  fullAt: Schema.NullOr(Schema.Finite),
});

export const AgentUsage = Schema.Struct({
  windows: Schema.Array(UsageWindow),
  extra: Schema.NullOr(
    Schema.Struct({
      used: Schema.Finite,
      limit: Schema.NullOr(Schema.Finite),
      currency: Schema.String,
    }),
  ),
});

export const AgentSignIn = Schema.Union([
  Schema.TaggedStruct('Starting', {}),
  Schema.TaggedStruct('Waiting', {
    link: Schema.String,
    code: Schema.NullOr(Schema.String),
    wantsCode: Schema.Boolean,
  }),
  Schema.TaggedStruct('Checking', {}),
  Schema.TaggedStruct('Failed', { why: Schema.String }),
]);

const Settings = {
  name: Schema.String,
  home: Schema.String,
  model: Schema.NullOr(Schema.String),
  effort: Schema.NullOr(Effort),
};

export const AgentSeen = Schema.Struct({
  agentId: Schema.String,
  kind: AgentKind,
  ...Settings,
  isFirst: Schema.Boolean,
  status: Schema.NullOr(AgentStatus),
  isChecking: Schema.Boolean,
  usage: Schema.NullOr(AgentUsage),
  signIn: Schema.NullOr(AgentSignIn),
});

export const AgentChange = Schema.Struct({
  name: Schema.optionalKey(Settings.name),
  home: Schema.optionalKey(Settings.home),
  model: Schema.optionalKey(Settings.model),
  effort: Schema.optionalKey(Settings.effort),
  isFirst: Schema.optionalKey(Schema.Literal(true)),
});

export const AgentsSeen = Schema.Struct({
  userHome: Schema.String,
  homes: Schema.Record(AgentKind, Schema.String),
  agents: Schema.Array(AgentSeen),
});

const OneAgent = { agentId: Schema.String };

export const AgentsCalls = RpcGroup.make(
  Rpc.make('Watch', { success: AgentsSeen, error: Refused, stream: true }),
  Rpc.make('Add', {
    payload: { ...OneAgent, name: Schema.String, home: Schema.String },
    error: Refused,
  }),
  Rpc.make('AddNew', {
    payload: { ...OneAgent, kind: AgentKind },
    success: Schema.Struct(OneAgent),
    error: Refused,
  }),
  Rpc.make('Change', {
    payload: { ...OneAgent, change: AgentChange },
    error: Refused,
  }),
  Rpc.make('Check', { payload: OneAgent, error: Refused }),
  Rpc.make('SignIn', { payload: OneAgent, error: Refused }),
  Rpc.make('GiveCode', {
    payload: { ...OneAgent, code: Schema.String },
    error: Refused,
  }),
  Rpc.make('StopSignIn', { payload: OneAgent, error: Refused }),
  Rpc.make('Remove', { payload: OneAgent, error: Refused }),
  Rpc.make('Restore', { payload: OneAgent, error: Refused }),
).prefix('Agents.');

export type AgentKind = typeof AgentKind.Type;
export type Effort = typeof Effort.Type;
export type AgentStatus = typeof AgentStatus.Type;
export type AgentUsage = typeof AgentUsage.Type;
export type AgentSignIn = typeof AgentSignIn.Type;
export type AgentSeen = typeof AgentSeen.Type;
export type AgentChange = typeof AgentChange.Type;
export type AgentsSeen = typeof AgentsSeen.Type;
