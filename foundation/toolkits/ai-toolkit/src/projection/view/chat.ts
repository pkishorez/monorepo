import { Schema } from 'effect';
import {
  ChannelSchema,
  ImageSchema,
  JobSchema,
  JobStatusSchema,
  QuestionSchema,
  ReplySchema,
  ResultSchema,
  TodoSchema,
  ToolSchema,
  UsageSchema,
} from '../shared/index.ts';

const at = {
  id: Schema.String,
  run: Schema.NullOr(Schema.String),
  at: Schema.Finite,
};

export const WorkStatusSchema = Schema.Literals([
  'running',
  ...JobStatusSchema.literals,
]);

export const ChatItemSchema = Schema.Union([
  Schema.Struct({
    ...at,
    type: Schema.Literal('prompt'),
    text: Schema.String,
    images: Schema.Array(ImageSchema),
    steered: Schema.Boolean,
  }),
  Schema.Struct({
    ...at,
    type: Schema.Literal('text'),
    channel: ChannelSchema,
    text: Schema.String,
  }),
  Schema.Struct({
    ...at,
    type: Schema.Literal('tool'),
    tool: ToolSchema,
    status: WorkStatusSchema,
    result: Schema.optionalKey(ResultSchema),
    job: Schema.optionalKey(Schema.String),
    agent: Schema.optionalKey(Schema.String),
    ended: Schema.optionalKey(Schema.Finite),
  }),
  Schema.Struct({
    ...at,
    type: Schema.Literal('agent'),
    agent: Schema.String,
  }),
  Schema.Struct({
    ...at,
    type: Schema.Literal('question'),
    question: QuestionSchema,
    status: Schema.Literals(['open', 'answered', 'expired']),
    reply: Schema.optionalKey(ReplySchema),
  }),
  Schema.Struct({
    ...at,
    type: Schema.Literal('plan'),
    todos: Schema.Array(TodoSchema),
  }),
  Schema.Struct({
    ...at,
    type: Schema.Literal('end'),
    status: Schema.Literals([
      'completed',
      'cancelled',
      'failed',
      'interrupted',
    ]),
    fork: Schema.optionalKey(Schema.String),
    error: Schema.optionalKey(Schema.String),
    usage: Schema.optionalKey(UsageSchema),
  }),
  Schema.Struct({
    ...at,
    type: Schema.Literal('error'),
    message: Schema.String,
  }),
  Schema.Struct({
    ...at,
    type: Schema.Literal('notice'),
    text: Schema.String,
  }),
  Schema.Struct({
    ...at,
    type: Schema.Literal('unknown'),
    data: Schema.Json,
  }),
]);

export const ChatAgentSchema = Schema.Struct({
  id: Schema.String,
  parent: Schema.NullOr(Schema.String),
  status: WorkStatusSchema,
  began: Schema.optionalKey(Schema.Finite),
  ended: Schema.optionalKey(Schema.Finite),
  error: Schema.optionalKey(Schema.String),
  call: Schema.optionalKey(Schema.String),
  title: Schema.optionalKey(Schema.String),
  prompt: Schema.optionalKey(Schema.String),
  agentType: Schema.optionalKey(Schema.String),
  model: Schema.optionalKey(Schema.String),
  items: Schema.Array(ChatItemSchema),
});

export const ChatSchema = Schema.Struct({
  running: Schema.Boolean,
  items: Schema.Array(ChatItemSchema),
  queued: Schema.Array(
    Schema.Struct({
      ...at,
      text: Schema.String,
      images: Schema.Array(ImageSchema),
    }),
  ),
  agents: Schema.Record(Schema.String, ChatAgentSchema),
  jobs: Schema.Array(
    Schema.Struct({ ...JobSchema.fields, status: WorkStatusSchema }),
  ),
  context: Schema.optionalKey(
    Schema.Struct({
      used: Schema.Finite,
      size: Schema.optionalKey(Schema.Finite),
    }),
  ),
});

export type WorkStatus = typeof WorkStatusSchema.Type;
export type ChatItem = typeof ChatItemSchema.Type;
export type ChatAgent = typeof ChatAgentSchema.Type;
export type Chat = typeof ChatSchema.Type;
