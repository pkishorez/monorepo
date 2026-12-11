import { Schema } from 'effect';
import { MessageSchema } from '@kestack/ai-toolkit/projection';
import { Actor } from '@kestack/kabuki';
import { StdTableService } from '@kestack/std-toolkit/db';
import {
  AlreadyAnswered,
  ApprovalNotFound,
  ApprovalRow,
  BotNotFound,
  BotRow,
  Catalogue,
  Instructions,
  Name,
  SessionBusy,
  SessionNotFound,
  SessionRow,
  Status,
  Text,
} from '../../../../actions.ts';
import {
  AppPick,
  ApprovalStored,
  BotStored,
  botTable,
  Schedule,
  SessionStored,
  Web,
} from '../../../../tables.ts';
import { Harness } from '../../../services/harness/contract/index.ts';
import { Ids } from '../../../services/ids/contract/index.ts';
import { Upstream } from '../../../services/upstream/contract/index.ts';

const Rows = {
  bots: Schema.Array(BotStored),
  sessions: Schema.Array(SessionStored),
  approvals: Schema.Array(ApprovalStored),
  favourites: Schema.Array(Schema.String),
};

export const BotShape = Actor.define('Bot', {
  description:
    'The Bot Plugin server: keeps every bot, session, entry and approval in its table, starts each bot on its schedule, runs each running session as a Child, and answers the UI.',
  requires: [
    StdTableService(botTable.meta.logicalName),
    Harness,
    Upstream,
    Ids,
  ],
  state: { Opening: {}, Open: {}, Failed: { why: Schema.String } },
  model: Rows,
  message: {
    Opened: Rows,
    OpenFailed: { why: Schema.String },
    BotSaved: { bot: BotStored },
    BotRan: { id: Schema.String, ranFor: Schema.Finite },
    BotRemoved: { id: Schema.String },
    SessionSaved: { session: SessionStored },
    ApprovalSaved: { approval: ApprovalStored },
    FavouritesSaved: { favourites: Schema.Array(Schema.String) },
  },
  operations: {
    saveBot: {
      args: {
        id: Schema.NullOr(Schema.String),
        name: Name,
        instructions: Instructions,
        model: Schema.String,
        apps: Schema.Array(AppPick),
        web: Web,
        schedule: Schema.NullOr(Schedule),
      },
      result: BotRow,
      error: BotNotFound,
    },
    removeBot: {
      args: { id: Schema.String },
      result: Schema.Struct({ removed: Schema.String }),
      error: BotNotFound,
    },
    runBot: {
      args: { bot: Schema.String, message: Schema.NullOr(Text) },
      result: SessionRow,
      error: BotNotFound,
    },
    sendMessage: {
      args: { session: Schema.String, text: Text },
      result: SessionRow,
      error: Schema.Union([SessionNotFound, SessionBusy, BotNotFound]),
    },
    stopSession: {
      args: { session: Schema.String },
      result: SessionRow,
      error: SessionNotFound,
    },
    answer: {
      args: { approval: Schema.String, approve: Schema.Boolean },
      result: ApprovalRow,
      error: Schema.Union([ApprovalNotFound, AlreadyAnswered]),
    },
    setFavourites: {
      args: { models: Schema.Array(Schema.String) },
      result: Status,
    },
    status: { result: Status },
    apps: { result: Catalogue },
    watchBots: { stream: Schema.Array(BotRow) },
    watchSessions: { stream: Schema.Array(SessionRow) },
    watchApprovals: { stream: Schema.Array(ApprovalRow) },
    messages: {
      args: { session: Schema.String },
      stream: Schema.Array(MessageSchema),
      error: SessionNotFound,
    },
  },
});
