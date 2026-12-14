import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import {
  ChatEvent,
  ChatStatus,
  HeldRisk,
  ModelChoice,
  Provider,
  Tokens,
} from '@kestack/connect-plugin-contract/shared';
import {
  ChatNotFound,
  ChatRefused,
} from '@kestack/connect-cloud-contract/agent';
import { Agents } from '../../../../../../../services/agents/contract/index.js';
import { Chats } from '../../../../../../../services/chats/contract/index.js';
import { Door } from '../../../../../../../services/door/contract/index.js';
import { Target } from '../../../../../../../services/target/contract/index.js';

export const Fresh = Schema.Struct({
  computer: Schema.String,
  target: Schema.String,
  model: ModelChoice,
  skill: Schema.NullOr(Schema.String),
  at: Schema.Finite,
});

const Input = Schema.Struct({
  plugin: Schema.String,
  chat: Schema.String,
  computerId: Schema.String,
  fresh: Schema.NullOr(Fresh),
});

export const Kept = Schema.Struct({
  computer: Schema.String,
  target: Schema.String,
  model: ModelChoice,
  session: Schema.NullOr(Schema.String),
  title: Schema.NullOr(Schema.String),
  startedAt: Schema.Finite,
  updatedAt: Schema.Finite,
  tokens: Tokens,
  skill: Schema.NullOr(Schema.String),
  unseen: Schema.Boolean,
});
export type Kept = typeof Kept.Type;

export const Approval = Schema.Struct({
  id: Schema.String,
  call: Schema.String,
  tool: Schema.String,
  input: Schema.String,
  risk: HeldRisk,
  state: Schema.Literals(['waiting', 'approved', 'declined']),
  result: Schema.NullOr(Schema.String),
  failed: Schema.Boolean,
  calledAt: Schema.NullOr(Schema.Finite),
  told: Schema.Boolean,
  askedAt: Schema.Finite,
  answeredAt: Schema.NullOr(Schema.Finite),
  by: Schema.NullOr(Schema.String),
});
export type Approval = typeof Approval.Type;

const Logged = Schema.Struct({
  kind: Schema.Literals(['agent', 'chat']),
  at: Schema.Finite,
  data: Schema.String,
});

const RowEdit = Schema.Struct({
  model: Schema.optionalKey(ModelChoice),
  session: Schema.optionalKey(Schema.NullOr(Schema.String)),
  title: Schema.optionalKey(Schema.NullOr(Schema.String)),
  status: Schema.optionalKey(ChatStatus),
  updatedAt: Schema.optionalKey(Schema.Finite),
  tokens: Schema.optionalKey(Tokens),
  next: Schema.optionalKey(Schema.NullOr(Schema.String)),
  unseen: Schema.optionalKey(Schema.Boolean),
});

export const Unkept = Schema.TaggedUnion({
  Event: { event: Logged },
  Approval: { approval: Approval },
  Row: { edit: RowEdit },
});
export type Unkept = typeof Unkept.Type;

const Credential = Schema.Struct({ value: Schema.String, at: Schema.Finite });

const Ack = Schema.Struct({ from: Schema.Finite, before: Schema.Finite });

export const Ending = Schema.Struct({
  status: Schema.Literals(['completed', 'failed', 'cancelled']),
  error: Schema.NullOr(Schema.String),
});

const Turn = {
  turn: Schema.Finite,
  prompt: Schema.String,
  ending: Schema.NullOr(Ending),
};

const Refused = Schema.Union([ChatNotFound, ChatRefused]);

export const ChatShape = Actor.define('Chat', {
  description:
    'One Chat, from its log in chats.db: the message waiting for the next turn, the credential to reach its Target, its held calls, and the turn the agent runs behind its Door',
  requires: [Chats, Agents, Door, Target],
  input: Input,
  props: {
    local: Schema.NullOr(
      Schema.Struct({ port: Schema.Finite, token: Schema.String }),
    ),
    off: Schema.Array(Provider),
  },
  model: {
    ...Input.fields,
    kept: Schema.NullOr(Kept),
    next: Schema.NullOr(Schema.String),
    credential: Schema.NullOr(Credential),
    approvals: Schema.Array(Approval),
    turns: Schema.Finite,
    watching: Schema.Finite,
    events: Schema.Finite,
    written: Schema.Finite,
    unkept: Schema.Array(Unkept),
    acks: Schema.Record(Schema.String, Ack),
  },
  state: {
    Recovering: {},
    Idle: {},
    Running: Turn,
    Cancelling: { ...Turn, dropped: Schema.Boolean },
    Waiting: {},
    Calling: {},
    Failed: { why: Schema.String },
    Gone: {},
  },
  message: {
    Recovered: {
      kept: Kept,
      status: ChatStatus,
      next: Schema.NullOr(Schema.String),
      events: Schema.Finite,
      approvals: Schema.Array(Approval),
      fresh: Schema.Boolean,
      at: Schema.Finite,
    },
    Missing: {},
    Prompted: {
      text: Schema.String,
      model: Schema.NullOr(ModelChoice),
      credential: Schema.NullOr(Schema.String),
      nonce: Schema.String,
      at: Schema.Finite,
    },
    Answered: {
      approval: Schema.String,
      approve: Schema.Boolean,
      credential: Schema.NullOr(Schema.String),
      nonce: Schema.String,
      at: Schema.Finite,
    },
    CancelAsked: { at: Schema.Finite },
    AckTaken: { nonce: Schema.String },
    Watched: {},
    Unwatched: {},
    Logged: { count: Schema.Finite },
    Streamed: {
      event: Logged,
      session: Schema.NullOr(Schema.String),
      usage: Schema.NullOr(Tokens),
      ending: Schema.NullOr(Ending),
    },
    ApprovalHeld: { approval: Approval },
    Noted: { text: Schema.String, at: Schema.Finite },
    TurnEnded: { at: Schema.Finite },
    TurnFailed: { why: Schema.String, at: Schema.Finite },
    CallStarted: { approval: Schema.String, at: Schema.Finite },
    CallMade: {
      approval: Schema.String,
      result: Schema.String,
      failed: Schema.Boolean,
      at: Schema.Finite,
    },
    CallsAway: { at: Schema.Finite },
    CallsMade: { at: Schema.Finite },
  },
  emits: {
    Noticed: { status: ChatStatus, unseen: Schema.Boolean, at: Schema.Finite },
    Missing: {},
  },
  operations: {
    prompt: {
      args: {
        text: Schema.String,
        model: Schema.optionalKey(ModelChoice),
        credential: Schema.optionalKey(Schema.String),
      },
      result: Schema.Struct({ from: Schema.Finite, before: Schema.Finite }),
      error: Refused,
    },
    answer: {
      args: {
        approval: Schema.String,
        approve: Schema.Boolean,
        credential: Schema.optionalKey(Schema.String),
      },
      result: Schema.Void,
      error: Refused,
    },
    cancel: { result: Schema.Void, error: Refused },
    follow: {
      args: { from: Schema.Finite, ends: Schema.NullOr(Schema.Finite) },
      stream: ChatEvent,
      error: Refused,
    },
  },
});
