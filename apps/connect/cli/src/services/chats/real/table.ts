import { Schema } from 'effect';
import { StdTable } from '@kestack/std-toolkit/db';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

const KeptModel = Schema.Struct({
  provider: Schema.String,
  model: Schema.String,
  effort: Schema.optionalKey(Schema.String),
});

export const ChatSchema = EntityESchema.make('Chat', 'id', {
  plugin: Schema.String,
  computer: Schema.String,
  target: Schema.String,
  model: KeptModel,
  session: Schema.NullOr(Schema.String),
  title: Schema.NullOr(Schema.String),
  status: Schema.String,
  startedAt: Schema.Finite,
  updatedAt: Schema.Finite,
  tokens: Schema.Struct({ input: Schema.Finite, output: Schema.Finite }),
  events: Schema.Finite,
  next: Schema.NullOr(Schema.String),
  unseen: Schema.Boolean,
  skill: Schema.NullOr(Schema.String),
}).build();

export const EventSchema = EntityESchema.make('Event', 'id', {
  chat: Schema.String,
  at: Schema.Finite,
  kind: Schema.String,
  data: Schema.String,
}).build();

export const ApprovalSchema = EntityESchema.make('Approval', 'id', {
  chat: Schema.String,
  call: Schema.String,
  tool: Schema.String,
  input: Schema.String,
  risk: Schema.String,
  state: Schema.String,
  result: Schema.NullOr(Schema.String),
  failed: Schema.Boolean,
  calledAt: Schema.NullOr(Schema.Finite),
  told: Schema.Boolean,
  askedAt: Schema.Finite,
  answeredAt: Schema.NullOr(Schema.Finite),
}).build();

const table = StdTable.define('chats').primary('pk', 'sk').build();

const chats = table.entity(ChatSchema).primary().build();

const events = table
  .entity(EventSchema)
  .primary({ pk: ['chat'] })
  .build();

const approvals = table
  .entity(ApprovalSchema)
  .primary({ pk: ['chat'] })
  .build();

export const chatsTable = StdTable.make(table, { chats, events, approvals });
