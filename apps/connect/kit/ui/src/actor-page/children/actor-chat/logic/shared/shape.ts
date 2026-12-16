import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import { ModelChoice } from '@kestack/connect-plugin-contract/shared';
import { Here } from '../../../../../services/here/contract/index.js';
import { Host } from '../../../../../services/host/contract/index.js';
import {
  AgentChoices,
  ChatList,
  ChatLog,
  Transport,
} from '../../../../../shared/index.js';

export const Link = Schema.Struct({
  computer: Schema.String,
  chat: Schema.String,
});
export type Link = typeof Link.Type;

export const Pick = Schema.Struct({
  computer: Schema.String,
  model: ModelChoice,
});
export type Pick = typeof Pick.Type;

export const CardLoad = Schema.Union([
  Schema.TaggedStruct('Loaded', { data: Schema.Unknown }),
  Schema.TaggedStruct('Failed', { why: Schema.String }),
]);
export type CardLoad = typeof CardLoad.Type;

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const ChatShape = Actor.define('Chat', {
  description:
    'The chat with an agent about this app: a sheet the page opens from the chat button in its header, the agent it runs on, the newest Chats, what was said, and a Card before any risky change',
  requires: [
    Host,
    Here,
    Transport,
    ...Replica.requires(ChatLog),
    ...Replica.requires(ChatList),
    ...Replica.requires(AgentChoices),
  ],
  props: {
    title: Schema.String,
    target: Schema.NullOr(Schema.String),
    asked: Schema.Finite,
  },
  model: {
    open: Schema.Boolean,
    full: Schema.Boolean,
    heard: Schema.Finite,
    current: Schema.NullOr(Link),
    touched: Schema.Boolean,
    picked: Schema.NullOr(Pick),
    asked: Schema.Finite,
    turns: Schema.Finite,
    answers: Schema.Record(Schema.String, Schema.Boolean),
    cards: Schema.Record(Schema.String, CardLoad),
    settings: Schema.Boolean,
  },
  data: {
    log: ChatLog.data,
    chats: ChatList.data,
    choices: AgentChoices.data,
  },
  state: {
    Idle: {},
    Starting: { text: Schema.String, turn: Schema.Finite },
    Sending: {
      text: Schema.String,
      turn: Schema.Finite,
      said: Schema.Finite,
    },
    Refused: { why: Schema.String },
    Closing: { approval: Schema.String },
  },
  message: {
    Opened: asked({}, 'Open the chat, as the chat button does'),
    Closed: asked({}, 'Close the chat; a Chat that is running goes on'),
    Resized: asked(
      { full: Schema.Boolean },
      'Give the chat the whole page, or half of it again; on a desktop, the whole window or the side',
    ),
    NewChatAsked: asked(
      {},
      'Start over with an empty Chat; the next message starts it on the chosen agent',
    ),
    ChatPicked: asked(
      Link.fields,
      'Open one of the newest Chats, by its Computer and id',
    ),
    ModelPicked: asked(
      Pick.fields,
      'Choose the Computer and model of a new Chat; once it has started only its model may change, within its provider',
    ),
    Sent: asked(
      { text: Schema.String },
      'Send a message: it starts a Chat when none is open',
    ),
    Answered: asked(
      { approval: Schema.String, approve: Schema.Boolean },
      'Approve or decline the change a Card asks for, by its approval id',
    ),
    Stopped: asked({}, 'Stop the turn the agent is running'),
    SettingsAsked: asked(
      {},
      'Open the Hub’s Settings at the Computers, to turn an agent on when none is ready',
    ),
    SettingsOffered: {},
    LinkAsked: Link.fields,
    NewestKnown: Link.fields,
    Heard: {},
    ChatBegan: { ...Link.fields, turn: Schema.Finite },
    StartFailed: { why: Schema.String, turn: Schema.Finite },
    SendFailed: { why: Schema.String, turn: Schema.Finite },
    Refused: { why: Schema.String },
    Responded: {
      approval: Schema.String,
      approved: Schema.Boolean,
      why: Schema.NullOr(Schema.String),
    },
    CardLoaded: { approval: Schema.String, data: Schema.Unknown },
    CardFailed: { approval: Schema.String, why: Schema.String },
    ClosingEnded: {},
  },
});
