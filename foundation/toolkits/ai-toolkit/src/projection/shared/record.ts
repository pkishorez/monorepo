import { Schema } from 'effect';
import {
  ChannelSchema,
  JobSchema,
  JobStatusSchema,
  OutcomeSchema,
  QuestionSchema,
  ReplySchema,
  StarterSchema,
} from './message.ts';

export const HarnessSchema = Schema.Literals([
  'claude',
  'codex',
  'opencode',
  'antigravity',
]);

export const DataSchema = Schema.Union([
  Schema.Struct({ type: Schema.Literal('started'), by: StarterSchema }),
  Schema.Struct({
    type: Schema.Literal('prompted'),
    prompt: Schema.String,
    images: Schema.Array(
      Schema.Struct({ mediaType: Schema.String, data: Schema.String }),
    ),
  }),
  Schema.Struct({ type: Schema.Literal('queued'), position: Schema.Finite }),
  Schema.Struct({ type: Schema.Literal('began') }),
  Schema.Struct({ type: Schema.Literal('raw'), record: Schema.Unknown }),
  Schema.Struct({
    type: Schema.Literal('text'),
    block: Schema.String,
    channel: ChannelSchema,
    agent: Schema.NullOr(Schema.String),
    offset: Schema.Finite,
    text: Schema.String,
  }),
  Schema.Struct({ type: Schema.Literal('steered'), native: Schema.Unknown }),
  Schema.Struct({
    type: Schema.Literal('asked'),
    request: Schema.String,
    agent: Schema.NullOr(Schema.String),
    native: Schema.Unknown,
  }),
  Schema.Struct({
    type: Schema.Literal('answered'),
    request: Schema.String,
    reply: ReplySchema,
  }),
  Schema.Struct({
    type: Schema.Literal('expired'),
    request: Schema.String,
  }),
  Schema.Struct({ type: Schema.Literal('jobStarted'), job: JobSchema }),
  Schema.Struct({
    type: Schema.Literal('jobEnded'),
    job: Schema.String,
    status: JobStatusSchema,
  }),
  Schema.Struct({
    type: Schema.Literal('ended'),
    status: OutcomeSchema,
    at: Schema.optionalKey(Schema.String),
    error: Schema.optionalKey(Schema.String),
    native: Schema.optionalKey(Schema.Unknown),
  }),
  Schema.Struct({ type: Schema.Literal('interrupted') }),
]);

export const RecordSchema = Schema.Struct({
  type: Schema.Literal('record'),
  session: Schema.String,
  run: Schema.NullOr(Schema.String),
  at: Schema.Finite,
  harness: HarnessSchema,
  version: Schema.NullOr(Schema.String),
  data: DataSchema,
});

export const StatusSchema = Schema.Literals([
  'starting',
  'working',
  'waiting',
  'idle',
  'stopped',
]);

export const SessionSchema = Schema.Struct({
  type: Schema.Literal('session'),
  session: Schema.String,
  harness: HarnessSchema,
  status: StatusSchema,
  queued: Schema.Finite,
  questions: Schema.Array(QuestionSchema),
  jobs: Schema.Array(JobSchema),
  error: Schema.optionalKey(Schema.String),
});

export const EventSchema = Schema.Union([RecordSchema, SessionSchema]);

export type Harness = typeof HarnessSchema.Type;
export type Data = typeof DataSchema.Type;
export type AgentRecord = typeof RecordSchema.Type;
export type Status = typeof StatusSchema.Type;
export type Session = typeof SessionSchema.Type;
export type Event = typeof EventSchema.Type;
