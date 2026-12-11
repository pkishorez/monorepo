import { Schema } from 'effect';
import { MessageSchema } from '@kestack/ai-toolkit/projection';
import { Actor } from '@kestack/kabuki';
import { Phone, Plugin, Transport } from '@kestack/connect-plugin/ui';
import {
  ApprovalRow,
  BotRow,
  Catalogue,
  INSTRUCTIONS_MAX,
  MESSAGE_MAX,
  NAME_MAX,
  SessionRow,
  Status,
  watchApprovals,
  watchBots,
  watchSessions,
} from '../../../../actions.ts';
import { BotPlugin } from '../../../../plugin.ts';
import { AppPick, Schedule, Web } from '../../../../tables.ts';

export const BotReplica = Plugin.replica(BotPlugin, {
  bots: { from: watchBots },
  sessions: { from: watchSessions },
  approvals: { from: watchApprovals },
});

export const Seen = Schema.Struct({
  computer: Schema.String,
  heard: Schema.Boolean,
  bots: Schema.Array(BotRow),
  sessions: Schema.Array(SessionRow),
  approvals: Schema.Array(ApprovalRow),
  status: Schema.NullOr(Status),
});
export type Seen = typeof Seen.Type;

const Where = { computer: Schema.String, id: Schema.String };

export const Page = Schema.Union([
  Schema.TaggedStruct('Inbox', {}),
  Schema.TaggedStruct('Bots', {}),
  Schema.TaggedStruct('Bot', Where),
  Schema.TaggedStruct('Session', Where),
  Schema.TaggedStruct('Editor', {
    computer: Schema.NullOr(Schema.String),
    id: Schema.NullOr(Schema.String),
  }),
]);
export type Page = typeof Page.Type;

export const Draft = Schema.Struct({
  computer: Schema.NullOr(Schema.String),
  name: Schema.String,
  instructions: Schema.String,
  model: Schema.String,
  apps: Schema.Array(AppPick),
  web: Web,
  schedule: Schema.NullOr(Schedule),
});
export type Draft = typeof Draft.Type;

export const Change = Schema.TaggedUnion({
  Save: {},
  Star: {},
  Remove: { id: Schema.String },
  Run: {
    bot: Schema.String,
    message: Schema.NullOr(Schema.String),
    link: Schema.NullOr(Schema.String),
  },
  Send: { session: Schema.String, text: Schema.String },
  Stop: { session: Schema.String },
  Answer: { approval: Schema.String, approve: Schema.Boolean },
});
export type Change = typeof Change.Type;

export const Missed = Schema.Struct({
  computer: Schema.String,
  change: Change,
  why: Schema.NullOr(Schema.String),
});
export type Missed = typeof Missed.Type;

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

const Name = Schema.String.check(Schema.isMaxLength(NAME_MAX));

const Instructions = Schema.String.check(Schema.isMaxLength(INSTRUCTIONS_MAX));

const Text = Schema.String.check(Schema.isMaxLength(MESSAGE_MAX));

export const SharedLink = Schema.Struct({
  id: Schema.String,
  url: Schema.String,
});
export type SharedLink = typeof SharedLink.Type;

export const BotsShape = Actor.define('Bots', {
  description:
    'Every bot on every Computer, in three places: the Inbox (what needs the person, what is running, what just finished), a bot (its job, its sessions, Run now), and a session (what the bot said and did, with its approvals); and the form that makes or edits a bot.',
  requires: [BotReplica, Transport, Phone],
  props: Plugin.All,
  model: {
    page: Page,
    seen: Schema.Array(Seen),
    draft: Draft,
    message: Schema.String,
    shared: Schema.Array(SharedLink),
    busy: Schema.Array(Schema.String),
    missed: Schema.Array(Missed),
  },
  data: {
    messages: {
      schema: Schema.NullOr(Schema.Array(MessageSchema)),
      initial: null,
    },
    catalogue: { schema: Schema.NullOr(Catalogue), initial: null },
  },
  message: {
    InboxShown: asked(
      {},
      'Show the Inbox: approvals waiting, sessions running and the ones just finished, on every Computer',
    ),
    BotsShown: asked({}, 'Show every bot on every Computer'),
    BotOpened: asked(
      { computer: Schema.String, id: Schema.String },
      'Open one bot, by its Computer and id',
    ),
    SessionOpened: asked(
      { computer: Schema.String, id: Schema.String },
      'Open one session, by its Computer and id',
    ),
    BackAsked: asked(
      {},
      'Go back one place: from a session to its bot, from a bot or the form to the list it came from',
    ),
    NewBotAsked: asked(
      {},
      'Open the form for a new bot, filled in but for its name, instructions and apps',
    ),
    EditAsked: asked({}, 'Open the form for the bot shown'),
    NameDrafted: asked({ name: Name }, 'Type the bot’s name'),
    InstructionsDrafted: asked(
      { instructions: Instructions },
      'Type what the bot should do',
    ),
    ComputerChosen: asked(
      { computer: Schema.String },
      'Choose the Computer a new bot runs on, by its id; the apps it may use are then that Computer’s',
    ),
    AppTicked: asked(
      { plugin: Schema.String, ticked: Schema.Boolean },
      'Let the bot use one app, by its Plugin name, or not; a ticked app starts on any Computer, asking first',
    ),
    AppComputersChosen: asked(
      {
        plugin: Schema.String,
        computers: Schema.NullOr(Schema.Array(Schema.String)),
      },
      'Choose the Computers a ticked app may be used on, by their ids, or null for any',
    ),
    AppAskChosen: asked(
      { plugin: Schema.String, ask: Schema.Boolean },
      'Whether the bot asks the person before a risky action in one ticked app',
    ),
    ModelChosen: asked(
      { model: Schema.String },
      'Choose the model the bot runs on, by its id',
    ),
    WebChosen: asked(
      { search: Schema.Boolean, fetch: Schema.Boolean },
      'Whether the bot may search the web and read web pages',
    ),
    ScheduleChosen: asked(
      { schedule: Schema.NullOr(Schedule) },
      'Run the bot on its own on these weekdays at this time, in its Computer’s time zone, or null for only when asked',
    ),
    SaveAsked: asked({}, 'Save the bot in the form on its Computer'),
    RemoveAsked: asked({}, 'Remove the bot shown, with its sessions, for good'),
    RunAsked: asked({}, 'Run the bot shown now, as its instructions say'),
    MessageDrafted: asked(
      { text: Text },
      'Type a message to the bot or session shown',
    ),
    SendAsked: asked(
      {},
      'Send the typed message: on a bot it starts a session, on a session it carries on',
    ),
    StopAsked: asked({}, 'Stop the session shown'),
    Answered: asked(
      {
        computer: Schema.String,
        approval: Schema.String,
        approve: Schema.Boolean,
      },
      'Approve or decline one waiting action, by its Computer and id; the bot is told and carries on',
    ),
    FavouriteToggled: asked(
      { computer: Schema.String, model: Schema.String },
      'Star or unstar one model on a Computer; the first star is the default for a new bot',
    ),
    LinkDropped: asked(
      { id: Schema.String },
      'Forget a link shared from another app without giving it to a bot',
    ),
    ChangeRetried: asked(
      { computer: Schema.String, change: Change },
      'Try a change again that its Computer did not take',
    ),
    Dropped: asked(
      { computer: Schema.String, change: Change },
      'Give up on a change that its Computer did not take',
    ),
    LinkShared: { id: Schema.String, url: Schema.String },
    Seen: Seen,
    Saved: { computer: Schema.String, id: Schema.String },
    Started: {
      computer: Schema.String,
      id: Schema.String,
      link: Schema.NullOr(Schema.String),
    },
    Starred: { computer: Schema.String, status: Status },
    Ended: { computer: Schema.String, change: Change },
    Failed: Missed.fields,
  },
});
