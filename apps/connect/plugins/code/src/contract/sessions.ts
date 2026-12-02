import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { MessageSchema, ReplySchema } from '@kestack/ai-toolkit/projection';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import {
  FolderNotFound,
  GitFailed,
  HarnessFailed,
  HarnessNotEnabled,
  NotForkable,
  ProjectNotFound,
  QuestionNotAsked,
  SessionNotFound,
  SwitchNotConfirmed,
  WhereBlocked,
} from './errors.ts';
import { Effort, Harness } from './harnesses.ts';
import { Level } from './permissions.ts';
import { Where } from './projects.ts';

export const PROMPT_MAX = 100_000;

export const PAGE = 50;

export const SessionState = Schema.Literals([
  'idle',
  'running',
  'failed',
  'cancelled',
  'interrupted',
]);
export type SessionState = typeof SessionState.Type;

export const Settings = Schema.Struct({
  model: Schema.String,
  effort: Schema.NullOr(Effort),
  permission: Level,
});
export type Settings = typeof Settings.Type;

export const ForkedFrom = Schema.Struct({
  session: Schema.String,
  record: Schema.String,
});

export const Session = EntityESchema.make('Session', 'id', {
  project: Schema.String,
  folder: Schema.String,
  branch: Schema.NullOr(Schema.String),
  harness: Harness,
  native: Schema.NullOr(Schema.String),
  ...Settings.fields,
  title: Schema.String,
  state: SessionState,
  needsYou: Schema.Boolean,
  forkedFrom: Schema.NullOr(ForkedFrom),
  settledAt: Schema.NullOr(Schema.Finite),
  createdAt: Schema.Finite,
  activeAt: Schema.Finite,
}).build();
export type Session = typeof Session.Type;

export const Attachment = Schema.Struct({
  name: Schema.String,
  type: Schema.String,
  data: Schema.String,
});
export type Attachment = typeof Attachment.Type;

export const Prompt = Schema.Trim.check(
  Schema.isMinLength(1),
  Schema.isMaxLength(PROMPT_MAX),
);

export const MessagePage = Schema.Struct({
  messages: Schema.Array(MessageSchema),
  older: Schema.NullOr(Schema.String),
  newest: Schema.NullOr(Schema.String),
});
export type MessagePage = typeof MessagePage.Type;

export const LiveBatch = Schema.Struct({
  messages: Schema.Array(MessageSchema),
  newest: Schema.String,
});
export type LiveBatch = typeof LiveBatch.Type;

export const WHOLE = 1_000_000;

export const START_STEPS = [
  'switchingBranch',
  'makingWorktree',
  'startingHarness',
] as const;

export const StartStep = Schema.Union([
  Schema.TaggedStruct('Step', {
    step: Schema.Literals(START_STEPS),
    state: Schema.Literals(['running', 'done']),
  }),
  Schema.TaggedStruct('Started', {
    session: Session.entity,
    prompt: Schema.String,
  }),
]);
export type StartStep = typeof StartStep.Type;

const Id = Schema.NonEmptyString;

const NewId = Schema.String.check(Schema.isPattern(/^[A-Za-z0-9_-]+$/));

const OnSession = { session: Id };

export const SessionsApi = RpcGroup.make(
  Rpc.make('Sessions', {
    payload: { '>': Schema.NullOr(Session.entity) },
    success: Schema.Array(Session.entity),
    stream: true,
  }),
  Rpc.make('SettledSessions', {
    payload: { before: Schema.NullOr(Session.entity) },
    success: Schema.Array(Session.entity),
  }),
  Rpc.make('Session', {
    payload: OnSession,
    success: Session.entity,
    error: SessionNotFound,
  }),
  Rpc.make('Messages', {
    payload: { session: Id, before: Schema.NullOr(Schema.String) },
    success: MessagePage,
    error: SessionNotFound,
  }),
  Rpc.make('LiveMessages', {
    payload: { session: Id, after: Schema.NullOr(Schema.String) },
    success: LiveBatch,
    error: SessionNotFound,
    stream: true,
  }),
  Rpc.make('WholeMessage', {
    payload: { session: Id, id: Id },
    success: Schema.NullOr(MessageSchema),
    error: SessionNotFound,
  }),
  Rpc.make('Settle', {
    payload: OnSession,
    success: Session.entity,
    error: SessionNotFound,
  }),
  Rpc.make('Unsettle', {
    payload: OnSession,
    success: Session.entity,
    error: SessionNotFound,
  }),
  Rpc.make('StartSession', {
    payload: {
      id: NewId,
      project: Id,
      where: Where,
      confirmed: Schema.optionalKey(Schema.Boolean),
      harness: Harness,
      settings: Settings,
      text: Prompt,
      attachments: Schema.Array(Attachment),
    },
    success: StartStep,
    error: Schema.Union([
      ProjectNotFound,
      FolderNotFound,
      HarnessNotEnabled,
      WhereBlocked,
      SwitchNotConfirmed,
      GitFailed,
      HarnessFailed,
    ]),
    stream: true,
  }),
  Rpc.make('Send', {
    payload: {
      session: Id,
      text: Prompt,
      attachments: Schema.Array(Attachment),
      settings: Schema.optionalKey(Settings),
    },
    success: Schema.NullOr(Schema.String),
    error: Schema.Union([SessionNotFound, HarnessNotEnabled]),
  }),
  Rpc.make('Stop', {
    payload: OnSession,
    success: Schema.Void,
    error: SessionNotFound,
  }),
  Rpc.make('Questions', {
    payload: OnSession,
    success: Schema.Array(Schema.String),
    error: SessionNotFound,
    stream: true,
  }),
  Rpc.make('Answer', {
    payload: { session: Id, request: Id, reply: ReplySchema },
    success: Schema.Void,
    error: Schema.Union([SessionNotFound, QuestionNotAsked, HarnessFailed]),
  }),
  Rpc.make('Aside', {
    payload: { session: Id, text: Prompt },
    success: Schema.Void,
    error: Schema.Union([SessionNotFound, NotForkable, HarnessFailed]),
  }),
  Rpc.make('Fork', {
    payload: { session: Id, id: NewId, at: Id },
    success: Session.entity,
    error: Schema.Union([SessionNotFound, NotForkable]),
  }),
);
