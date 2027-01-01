import { Schema } from 'effect';

export const ImageSchema = Schema.Struct({
  mediaType: Schema.optionalKey(Schema.String),
  data: Schema.optionalKey(Schema.String),
  url: Schema.optionalKey(Schema.String),
  path: Schema.optionalKey(Schema.String),
});

export const ChoiceSchema = Schema.Struct({
  id: Schema.String,
  label: Schema.String,
  description: Schema.optionalKey(Schema.String),
});

export const ItemSchema = Schema.Struct({
  id: Schema.String,
  header: Schema.optionalKey(Schema.String),
  text: Schema.String,
  choices: Schema.Array(ChoiceSchema),
  multiple: Schema.Boolean,
  other: Schema.Boolean,
  secret: Schema.Boolean,
});

export const TodoSchema = Schema.Struct({
  text: Schema.String,
  status: Schema.Literals(['pending', 'running', 'done']),
});

export const FileEditSchema = Schema.Struct({
  path: Schema.String,
  op: Schema.Literals(['write', 'edit', 'delete', 'move']),
  before: Schema.optionalKey(Schema.String),
  after: Schema.optionalKey(Schema.String),
  patch: Schema.optionalKey(Schema.String),
  to: Schema.optionalKey(Schema.String),
});

export const UsageSchema = Schema.Struct({
  input: Schema.Finite,
  output: Schema.Finite,
  cacheRead: Schema.optionalKey(Schema.Finite),
  cacheWrite: Schema.optionalKey(Schema.Finite),
});

const tool = {
  type: Schema.Literal('tool'),
  id: Schema.String,
  name: Schema.String,
  title: Schema.String,
  truncated: Schema.optionalKey(Schema.Boolean),
};

export const ToolSchema = Schema.Union([
  Schema.Struct({
    ...tool,
    kind: Schema.Literal('read'),
    path: Schema.String,
    offset: Schema.optionalKey(Schema.Finite),
    limit: Schema.optionalKey(Schema.Finite),
  }),
  Schema.Struct({
    ...tool,
    kind: Schema.Literal('edit'),
    files: Schema.Array(FileEditSchema),
  }),
  Schema.Struct({
    ...tool,
    kind: Schema.Literal('command'),
    command: Schema.String,
    cwd: Schema.optionalKey(Schema.String),
    description: Schema.optionalKey(Schema.String),
  }),
  Schema.Struct({
    ...tool,
    kind: Schema.Literal('search'),
    pattern: Schema.String,
    path: Schema.optionalKey(Schema.String),
    glob: Schema.optionalKey(Schema.String),
  }),
  Schema.Struct({
    ...tool,
    kind: Schema.Literal('web'),
    url: Schema.optionalKey(Schema.String),
    query: Schema.optionalKey(Schema.String),
  }),
  Schema.Struct({
    ...tool,
    kind: Schema.Literal('agent'),
    prompt: Schema.String,
    description: Schema.optionalKey(Schema.String),
    agentType: Schema.optionalKey(Schema.String),
    model: Schema.optionalKey(Schema.String),
    agent: Schema.optionalKey(Schema.String),
  }),
  Schema.Struct({
    ...tool,
    kind: Schema.Literal('todo'),
    todos: Schema.Array(TodoSchema),
  }),
  Schema.Struct({
    ...tool,
    kind: Schema.Literal('question'),
    items: Schema.Array(ItemSchema),
  }),
  Schema.Struct({
    ...tool,
    kind: Schema.Literal('mcp'),
    server: Schema.String,
    tool: Schema.String,
    input: Schema.Json,
  }),
  Schema.Struct({
    ...tool,
    kind: Schema.Literal('other'),
    input: Schema.Json,
  }),
]);

export const ResultSchema = Schema.Struct({
  type: Schema.Literal('result'),
  call: Schema.String,
  output: Schema.String,
  truncated: Schema.Boolean,
  error: Schema.Boolean,
  images: Schema.optionalKey(Schema.Array(ImageSchema)),
  agent: Schema.optionalKey(Schema.String),
  files: Schema.optionalKey(Schema.Array(FileEditSchema)),
});

export const QuestionSchema = Schema.Struct({
  type: Schema.Literal('question'),
  request: Schema.String,
  call: Schema.optionalKey(Schema.String),
  kind: Schema.Literals(['approval', 'question']),
  title: Schema.String,
  detail: Schema.optionalKey(Schema.String),
  items: Schema.Array(ItemSchema),
});

export const ReplySchema = Schema.NullOr(
  Schema.Record(
    Schema.String,
    Schema.Struct({
      choices: Schema.Array(Schema.String),
      text: Schema.optionalKey(Schema.String),
    }),
  ),
);

export const JobSchema = Schema.Struct({
  id: Schema.String,
  kind: Schema.Literals(['command', 'agent', 'other']),
  title: Schema.String,
  call: Schema.optionalKey(Schema.String),
});

export const JobStatusSchema = Schema.Literals([
  'completed',
  'failed',
  'stopped',
]);

export const OutcomeSchema = Schema.Literals([
  'completed',
  'cancelled',
  'failed',
]);

export const ChannelSchema = Schema.Literals(['text', 'reasoning']);

export const StarterSchema = Schema.Literals(['user', 'agent']);

export const PartSchema = Schema.Union([
  Schema.Struct({ type: Schema.Literal('start'), by: StarterSchema }),
  Schema.Struct({
    type: Schema.Literal('prompt'),
    text: Schema.String,
    images: Schema.Array(ImageSchema),
    steered: Schema.Boolean,
  }),
  Schema.Struct({ type: Schema.Literal('queued'), position: Schema.Finite }),
  Schema.Struct({ type: Schema.Literal('began') }),
  Schema.Struct({
    type: Schema.Literal('text'),
    channel: ChannelSchema,
    block: Schema.String,
    offset: Schema.Finite,
    text: Schema.String,
  }),
  ToolSchema,
  Schema.Struct({
    type: Schema.Literal('named'),
    call: Schema.String,
    name: Schema.String,
    server: Schema.optionalKey(Schema.String),
    tool: Schema.optionalKey(Schema.String),
  }),
  ResultSchema,
  Schema.Struct({
    type: Schema.Literal('agent'),
    id: Schema.String,
    call: Schema.optionalKey(Schema.String),
    title: Schema.optionalKey(Schema.String),
    agentType: Schema.optionalKey(Schema.String),
    model: Schema.optionalKey(Schema.String),
  }),
  QuestionSchema,
  Schema.Struct({
    type: Schema.Literal('answered'),
    request: Schema.String,
    reply: ReplySchema,
  }),
  Schema.Struct({
    type: Schema.Literal('expired'),
    request: Schema.String,
  }),
  Schema.Struct({ type: Schema.Literal('job'), job: JobSchema }),
  Schema.Struct({
    type: Schema.Literal('jobEnd'),
    job: Schema.String,
    status: JobStatusSchema,
  }),
  Schema.Struct({
    type: Schema.Literal('plan'),
    todos: Schema.Array(TodoSchema),
  }),
  Schema.Struct({
    type: Schema.Literal('context'),
    used: Schema.Finite,
    size: Schema.optionalKey(Schema.Finite),
  }),
  Schema.Struct({ type: Schema.Literal('usage'), usage: UsageSchema }),
  Schema.Struct({
    type: Schema.Literal('end'),
    status: OutcomeSchema,
    at: Schema.optionalKey(Schema.String),
    error: Schema.optionalKey(Schema.String),
  }),
  Schema.Struct({ type: Schema.Literal('interrupted') }),
  Schema.Struct({
    type: Schema.Literal('error'),
    message: Schema.String,
  }),
  Schema.Struct({
    type: Schema.Literal('notice'),
    text: Schema.String,
  }),
  Schema.Struct({
    type: Schema.Literal('unknown'),
    data: Schema.Json,
  }),
]);

export const PROJECTION = 2;

export const MessageSchema = Schema.Struct({
  projection: Schema.Literal(PROJECTION),
  id: Schema.String,
  session: Schema.String,
  run: Schema.NullOr(Schema.String),
  at: Schema.Finite,
  agent: Schema.NullOr(Schema.String),
  parts: Schema.Array(PartSchema),
});

export type Image = typeof ImageSchema.Type;
export type Choice = typeof ChoiceSchema.Type;
export type Item = typeof ItemSchema.Type;
export type Todo = typeof TodoSchema.Type;
export type FileEdit = typeof FileEditSchema.Type;
export type Usage = typeof UsageSchema.Type;
export type Tool = typeof ToolSchema.Type;
export type ToolKind = Tool['kind'];
export type Result = typeof ResultSchema.Type;
export type Question = typeof QuestionSchema.Type;
export type Part = typeof PartSchema.Type;
export type Message = typeof MessageSchema.Type;
export type Reply = typeof ReplySchema.Type;
export type Job = typeof JobSchema.Type;
export type JobStatus = typeof JobStatusSchema.Type;
export type Outcome = typeof OutcomeSchema.Type;
export type Channel = typeof ChannelSchema.Type;
export type Starter = typeof StarterSchema.Type;
