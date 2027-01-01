import { Schema } from 'effect';
import { Accounts } from '@kestack/ai-toolkit/accounts';
import {
  AgentSignIn,
  AgentsSeen,
  AgentStatus,
  AgentUsage,
  ClaudeCodeWork,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { Actor } from '@kestack/kabuki';
import { AssistantData } from '../../../services/assistant-data/contract/index.ts';

const Id = Schema.String.annotate({ examples: ['claude', 'work'] });
const Provider = Schema.String.annotate({ examples: ['claude', 'openai'] });
const Home = Schema.String.annotate({
  examples: ['/Users/ada/.claude', '/Users/ada/.claude-work'],
});
const Turn = Schema.Finite.annotate({ examples: [1, 2] });
const At = Schema.Finite.annotate({ examples: [1, 5] });

const Agent = Schema.Struct({
  agentId: Id,
  list: Schema.Literal('all'),
  provider: Provider,
  name: Schema.String,
  home: Home,
  addedAt: At,
  removedAt: Schema.NullOr(At),
});

const Check = Schema.Struct({
  asked: Schema.Finite,
  answered: Schema.Finite,
  status: Schema.NullOr(AgentStatus),
});

const Usage = Schema.Struct({
  asked: Schema.Finite,
  usage: Schema.NullOr(AgentUsage),
});

const SignIn = Schema.Struct({
  turn: Schema.Finite,
  step: AgentSignIn,
  given: Schema.NullOr(Schema.String),
});

const Keeping = Schema.Struct({
  turn: Schema.Finite,
  before: Schema.NullOr(Agent),
});

export const Refused = Schema.TaggedStruct('Refused', { why: Schema.String });

const OneAgent = { agentId: Schema.String };

export const AgentsShape = Actor.define('Agents', {
  description:
    'The agents on this Computer: each an account of Claude, ChatGPT or another provider, how it is, what is left of its plan, signing in to it, and the Claude Code they need',
  requires: [Accounts, AssistantData],
  model: {
    agents: Schema.Array(Agent),
    checks: Schema.Record(Schema.String, Check),
    usages: Schema.Record(Schema.String, Usage),
    signIns: Schema.Record(Schema.String, SignIn),
    claudeCode: Schema.NullOr(ClaudeCodeWork),
    keeping: Schema.Record(Schema.String, Keeping),
    refused: Schema.Record(Schema.String, Schema.String),
    turn: Schema.Finite,
  },
  state: { Recovering: {}, Ready: {} },
  message: {
    Recovered: { agents: Schema.Array(Agent) },
    AddAsked: { agent: Agent },
    RenameAsked: { agentId: Id, name: Schema.String },
    CheckAsked: { agentId: Id },
    RemoveAsked: { agentId: Id, at: At },
    RestoreAsked: { agentId: Id },
    Checked: { agentId: Id, asked: Turn, status: AgentStatus },
    UsageRead: { agentId: Id, asked: Turn, usage: Schema.NullOr(AgentUsage) },
    SignInAsked: { agentId: Id },
    SignInShown: {
      agentId: Id,
      turn: Turn,
      link: Schema.String,
      code: Schema.NullOr(Schema.String),
      wantsCode: Schema.Boolean,
    },
    CodeGiven: { agentId: Id, code: Schema.String },
    SignInStopped: { agentId: Id },
    SignedIn: { agentId: Id, turn: Turn },
    NotSignedIn: { agentId: Id, turn: Turn, why: Schema.String },
    ClaudeCodeAsked: { work: Schema.Literals(['Installing', 'Updating']) },
    ClaudeCodeReady: {},
    ClaudeCodeUpdated: {},
    ClaudeCodeFailed: { why: Schema.String },
    Kept: { agentId: Id, turn: Turn },
    NotKept: { agentId: Id, turn: Turn, why: Schema.String },
  },
  operations: {
    agents: { args: {}, stream: AgentsSeen },
    add: {
      args: { ...OneAgent, provider: Schema.String },
      result: Schema.Struct(OneAgent),
      error: Refused,
    },
    rename: {
      args: { ...OneAgent, name: Schema.String },
      result: Schema.Void,
      error: Refused,
    },
    check: { args: OneAgent, result: Schema.Void, error: Refused },
    signIn: { args: OneAgent, result: Schema.Void, error: Refused },
    giveCode: {
      args: { ...OneAgent, code: Schema.String },
      result: Schema.Void,
      error: Refused,
    },
    stopSignIn: { args: OneAgent, result: Schema.Void, error: Refused },
    useKey: {
      args: { ...OneAgent, key: Schema.String },
      result: Schema.Void,
      error: Refused,
    },
    remove: { args: OneAgent, result: Schema.Void, error: Refused },
    installClaudeCode: { result: Schema.Void },
    updateClaudeCode: { result: Schema.Void },
  },
});

export type Agent = typeof Agent.Type;
