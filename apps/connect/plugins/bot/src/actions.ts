import { Schema } from 'effect';
import { MessageSchema } from '@kestack/ai-toolkit/projection';
import { Action } from '@kestack/connect-plugin';
import {
  AppPick,
  ApprovalState,
  Schedule,
  SessionState,
  StartedBy,
  Web,
} from './tables.ts';

export const NAME_MAX = 60;

export const INSTRUCTIONS_MAX = 8000;

export const MESSAGE_MAX = 8000;

export const BotRow = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  instructions: Schema.String,
  harness: Schema.String,
  model: Schema.String,
  apps: Schema.Array(AppPick),
  web: Web,
  schedule: Schema.NullOr(Schedule),
  nextRun: Schema.NullOr(Schema.Finite),
  createdAt: Schema.Finite,
});
export type BotRow = typeof BotRow.Type;

export const SessionRow = Schema.Struct({
  id: Schema.String,
  bot: Schema.String,
  title: Schema.String,
  state: SessionState,
  startedBy: StartedBy,
  last: Schema.String,
  error: Schema.NullOr(Schema.String),
  createdAt: Schema.Finite,
  updatedAt: Schema.Finite,
});
export type SessionRow = typeof SessionRow.Type;

export const ApprovalRow = Schema.Struct({
  id: Schema.String,
  session: Schema.String,
  bot: Schema.String,
  tool: Schema.String,
  app: Schema.String,
  action: Schema.String,
  computer: Schema.NullOr(Schema.String),
  computerName: Schema.NullOr(Schema.String),
  input: Schema.String,
  about: Schema.NullOr(Schema.String),
  state: ApprovalState,
  result: Schema.NullOr(Schema.String),
  failed: Schema.Boolean,
  askedAt: Schema.Finite,
  answeredAt: Schema.NullOr(Schema.Finite),
});
export type ApprovalRow = typeof ApprovalRow.Type;

export const Model = Schema.Struct({ id: Schema.String, name: Schema.String });
export type Model = typeof Model.Type;

export const Status = Schema.Struct({
  harness: Schema.Literal('claude'),
  state: Schema.Literals(['ready', 'missing', 'signedOut', 'broken']),
  version: Schema.NullOr(Schema.String),
  account: Schema.NullOr(Schema.String),
  problem: Schema.NullOr(Schema.String),
  models: Schema.Array(Model),
  favourites: Schema.Array(Schema.String),
});
export type Status = typeof Status.Type;

export const PlacedApp = Schema.Struct({
  name: Schema.String,
  title: Schema.String,
});

export const Place = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  online: Schema.Boolean,
  apps: Schema.Array(PlacedApp),
});
export type Place = typeof Place.Type;

export const Catalogue = Schema.Struct({
  computers: Schema.Array(Place),
  problem: Schema.NullOr(Schema.String),
});
export type Catalogue = typeof Catalogue.Type;

export class BotNotFound extends Schema.TaggedError<BotNotFound>()(
  'BotNotFound',
  { id: Schema.String },
) {}

export class SessionNotFound extends Schema.TaggedError<SessionNotFound>()(
  'SessionNotFound',
  { id: Schema.String },
) {}

export class SessionBusy extends Schema.TaggedError<SessionBusy>()(
  'SessionBusy',
  { id: Schema.String },
) {}

export class ApprovalNotFound extends Schema.TaggedError<ApprovalNotFound>()(
  'ApprovalNotFound',
  { id: Schema.String },
) {}

export class AlreadyAnswered extends Schema.TaggedError<AlreadyAnswered>()(
  'AlreadyAnswered',
  { id: Schema.String },
) {}

export const Name = Schema.Trim.check(
  Schema.isMinLength(1),
  Schema.isMaxLength(NAME_MAX),
);

export const Instructions = Schema.Trim.check(
  Schema.isMinLength(1),
  Schema.isMaxLength(INSTRUCTIONS_MAX),
);

export const Text = Schema.Trim.check(
  Schema.isMinLength(1),
  Schema.isMaxLength(MESSAGE_MAX),
);

export const saveBot = Action.make('save_bot', {
  input: {
    id: Schema.NullOr(Schema.String),
    name: Name,
    instructions: Instructions,
    model: Schema.String,
    apps: Schema.Array(AppPick),
    web: Web,
    schedule: Schema.NullOr(Schedule),
  },
  output: BotRow,
  error: BotNotFound,
  for: 'rpc',
  changes: true,
});

export const removeBot = Action.make('remove_bot', {
  input: { id: Schema.String },
  output: Schema.Struct({ removed: Schema.String }),
  error: BotNotFound,
  for: 'rpc',
  changes: true,
});

export const runBot = Action.make('run_bot', {
  input: { bot: Schema.String, message: Schema.NullOr(Text) },
  output: SessionRow,
  error: BotNotFound,
  for: 'rpc',
  changes: true,
});

export const sendMessage = Action.make('send_message', {
  input: { session: Schema.String, text: Text },
  output: SessionRow,
  error: Schema.Union([SessionNotFound, SessionBusy, BotNotFound]),
  for: 'rpc',
  changes: true,
});

export const stopSession = Action.make('stop_session', {
  input: { session: Schema.String },
  output: SessionRow,
  error: SessionNotFound,
  for: 'rpc',
  changes: true,
});

export const answer = Action.make('answer', {
  input: { approval: Schema.String, approve: Schema.Boolean },
  output: ApprovalRow,
  error: Schema.Union([ApprovalNotFound, AlreadyAnswered]),
  for: 'rpc',
  changes: true,
});

export const setFavourites = Action.make('set_favourites', {
  input: { models: Schema.Array(Schema.String) },
  output: Status,
  for: 'rpc',
  changes: true,
});

export const status = Action.make('status', {
  output: Status,
  for: 'rpc',
});

export const apps = Action.make('apps', {
  output: Catalogue,
  for: 'rpc',
});

export const watchBots = Action.stream('watch_bots', {
  output: Schema.Array(BotRow),
});

export const watchSessions = Action.stream('watch_sessions', {
  output: Schema.Array(SessionRow),
});

export const watchApprovals = Action.stream('watch_approvals', {
  output: Schema.Array(ApprovalRow),
});

export const messages = Action.stream('messages', {
  input: { session: Schema.String },
  output: Schema.Array(MessageSchema),
  error: SessionNotFound,
});
