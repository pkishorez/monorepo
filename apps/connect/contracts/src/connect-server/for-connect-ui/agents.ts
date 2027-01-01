import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Refused } from './refused.ts';

const CLAUDE = {
  id: 'claude',
  name: 'Claude',
  takesKey: false,
} as const;

export const MAIN_PROVIDERS = [
  CLAUDE,
  { id: 'openai', name: 'ChatGPT', takesKey: false },
  { id: 'xai', name: 'Grok', takesKey: false },
  { id: 'opencode-go', name: 'OpenCode Go', takesKey: false },
  { id: 'github-copilot', name: 'GitHub Copilot', takesKey: false },
  { id: 'google', name: 'Gemini', takesKey: true },
] as const satisfies ReadonlyArray<Provider>;

export const isClaude = ({ provider }: { readonly provider: string }) =>
  provider === CLAUDE.id;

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
  Schema.TaggedStruct('Missing', {}),
  Schema.TaggedStruct('Outdated', {
    version: Schema.String,
    canUpdate: Schema.Boolean,
  }),
  Schema.TaggedStruct('SignedOut', {}),
  Schema.TaggedStruct('Failed', { why: Schema.String }),
  Schema.TaggedStruct('Ready', {
    account: Schema.NullOr(Schema.String),
    plan: Schema.NullOr(Schema.String),
    models: Schema.Array(AgentModel),
  }),
]);

const UsageWindow = Schema.Struct({
  span: Schema.Literals(['now', 'week', 'month']),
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

export const AgentSeen = Schema.Struct({
  agentId: Schema.String,
  provider: Schema.String,
  name: Schema.String,
  takesKey: Schema.Boolean,
  status: Schema.NullOr(AgentStatus),
  isChecking: Schema.Boolean,
  usage: Schema.NullOr(AgentUsage),
  signIn: Schema.NullOr(AgentSignIn),
});

export const ClaudeCodeWork = Schema.Union([
  Schema.TaggedStruct('Installing', {}),
  Schema.TaggedStruct('Updating', {}),
  Schema.TaggedStruct('Failed', { why: Schema.String }),
]);

export const AgentsSeen = Schema.Struct({
  agents: Schema.Array(AgentSeen),
  claudeCode: Schema.NullOr(ClaudeCodeWork),
});

export const Provider = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  takesKey: Schema.Boolean,
});

const OneAgent = { agentId: Schema.String };

export const AgentsCalls = RpcGroup.make(
  Rpc.make('Watch', { success: AgentsSeen, error: Refused, stream: true }),
  Rpc.make('Providers', {
    success: Schema.Struct({ providers: Schema.Array(Provider) }),
    error: Refused,
  }),
  Rpc.make('Add', {
    payload: { ...OneAgent, provider: Schema.String },
    success: Schema.Struct(OneAgent),
    error: Refused,
  }),
  Rpc.make('Rename', {
    payload: { ...OneAgent, name: Schema.String },
    error: Refused,
  }),
  Rpc.make('Check', { payload: OneAgent, error: Refused }),
  Rpc.make('SignIn', { payload: OneAgent, error: Refused }),
  Rpc.make('GiveCode', {
    payload: { ...OneAgent, code: Schema.String },
    error: Refused,
  }),
  Rpc.make('StopSignIn', { payload: OneAgent, error: Refused }),
  Rpc.make('UseKey', {
    payload: { ...OneAgent, key: Schema.String },
    error: Refused,
  }),
  Rpc.make('Remove', { payload: OneAgent, error: Refused }),
  Rpc.make('InstallClaudeCode', { error: Refused }),
  Rpc.make('UpdateClaudeCode', { error: Refused }),
).prefix('Agents.');

export type Provider = typeof Provider.Type;
export type Effort = typeof Effort.Type;
export type AgentStatus = typeof AgentStatus.Type;
export type AgentUsage = typeof AgentUsage.Type;
export type AgentSignIn = typeof AgentSignIn.Type;
export type AgentSeen = typeof AgentSeen.Type;
export type ClaudeCodeWork = typeof ClaudeCodeWork.Type;
export type AgentsSeen = typeof AgentsSeen.Type;
