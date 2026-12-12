import { Schema } from 'effect';
import { StdTable } from '@kestack/std-toolkit/db';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

export const AppPick = Schema.Struct({
  plugin: Schema.String,
  computers: Schema.NullOr(Schema.Array(Schema.String)),
  ask: Schema.Boolean,
});
export type AppPick = typeof AppPick.Type;

export const Web = Schema.Struct({
  search: Schema.Boolean,
  fetch: Schema.Boolean,
});
export type Web = typeof Web.Type;

export const Schedule = Schema.Struct({
  days: Schema.Array(
    Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 6 })),
  ),
  time: Schema.String.check(Schema.isPattern(/^([01]\d|2[0-3]):[0-5]\d$/)),
});
export type Schedule = typeof Schedule.Type;

const botFields = {
  name: Schema.String,
  instructions: Schema.String,
  harness: Schema.String,
  model: Schema.String,
  apps: Schema.Array(AppPick),
  web: Web,
  schedule: Schema.NullOr(Schedule),
  ranFor: Schema.Finite,
  createdAt: Schema.Finite,
};

export const BotRecord = EntityESchema.make('Bot', 'id', botFields).build();

export const BotStored = Schema.Struct({ id: Schema.String, ...botFields });
export type BotStored = typeof BotStored.Type;

export const SessionState = Schema.Literals([
  'running',
  'waiting',
  'done',
  'failed',
  'stopped',
]);
export type SessionState = typeof SessionState.Type;

export const StartedBy = Schema.Literals(['message', 'run', 'schedule']);
export type StartedBy = typeof StartedBy.Type;

const sessionFields = {
  bot: Schema.String,
  title: Schema.String,
  state: SessionState,
  startedBy: StartedBy,
  turn: Schema.Finite,
  native: Schema.NullOr(Schema.String),
  next: Schema.NullOr(Schema.String),
  error: Schema.NullOr(Schema.String),
  last: Schema.String,
  entries: Schema.Finite,
  createdAt: Schema.Finite,
  updatedAt: Schema.Finite,
};

export const SessionRecord = EntityESchema.make(
  'Session',
  'id',
  sessionFields,
).build();

export const SessionStored = Schema.Struct({
  id: Schema.String,
  ...sessionFields,
});
export type SessionStored = typeof SessionStored.Type;

export const EntryKind = Schema.Literals(['agent', 'bot']);

const entryFields = {
  session: Schema.String,
  kind: EntryKind,
  at: Schema.Finite,
  data: Schema.String,
};

export const EntryRecord = EntityESchema.make(
  'Entry',
  'id',
  entryFields,
).build();

export const EntryStored = Schema.Struct({ id: Schema.String, ...entryFields });
export type EntryStored = typeof EntryStored.Type;

export const ApprovalState = Schema.Literals([
  'waiting',
  'approved',
  'declined',
  'called',
  'told',
]);
export type ApprovalState = typeof ApprovalState.Type;

const approvalFields = {
  session: Schema.String,
  bot: Schema.String,
  tool: Schema.String,
  app: Schema.String,
  computer: Schema.NullOr(Schema.String),
  computerName: Schema.NullOr(Schema.String),
  input: Schema.String,
  about: Schema.NullOr(Schema.String),
  state: ApprovalState,
  result: Schema.NullOr(Schema.String),
  failed: Schema.Boolean,
  askedAt: Schema.Finite,
  answeredAt: Schema.NullOr(Schema.Finite),
};

export const ApprovalRecord = EntityESchema.make(
  'Approval',
  'id',
  approvalFields,
).build();

export const ApprovalStored = Schema.Struct({
  id: Schema.String,
  ...approvalFields,
});
export type ApprovalStored = typeof ApprovalStored.Type;

export const SettingsRecord = EntityESchema.make('Settings', 'id', {
  favourites: Schema.Array(Schema.String),
}).build();

const table = StdTable.define('bot').primary('pk', 'sk').build();

const bots = table.entity(BotRecord).primary().build();

const sessions = table.entity(SessionRecord).primary().build();

const entries = table
  .entity(EntryRecord)
  .primary({ pk: ['session'] })
  .build();

const approvals = table
  .entity(ApprovalRecord)
  .primary({ pk: ['session'] })
  .build();

const settings = table.entity(SettingsRecord).primary().build();

export const botTable = StdTable.make(table, {
  bots,
  sessions,
  entries,
  approvals,
  settings,
});
