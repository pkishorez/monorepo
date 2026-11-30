import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { PluginLinks, PluginStatus } from '@kestack/connect/plugin';
import { Replica } from '@kestack/std-toolkit/replica';
import { Message, Session } from '../../../../server/rpc/bot/contract/index.ts';

export const Computer = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  status: Schema.NullOr(PluginStatus),
  reachable: Schema.Boolean,
});
export type Computer = typeof Computer.Type;

export const BotReplica = Replica.make('bot', {
  key: Schema.String,
  collections: { sessions: Session, messages: Message },
});

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const BotShape = Actor.define('Bot', {
  description:
    "The bot Plugin's screen: every chat with Claude Code on every Computer that runs bot, newest first, one chat open beside them, and a new chat.",
  requires: [PluginLinks],
  model: {
    computers: Schema.Array(Computer),
    heard: Schema.Boolean,
    left: Schema.NullOr(Schema.String),
  },
  state: Schema.TaggedUnion({
    Browsing: {},
    Starting: { id: Schema.String },
    Chatting: { computer: Schema.String, session: Schema.String },
  }),
  message: {
    ComputersChanged: { computers: Schema.Array(Computer) },
    NewChatOpened: asked(
      { id: Schema.String },
      'Start a new chat, named by this fresh id; its Computer and MCPs are picked next',
    ),
    ChatOpened: asked(
      { computer: Schema.String, session: Schema.String },
      'Open one chat, by the id of the Computer it runs on and its own id',
    ),
    ChatClosed: asked(
      {},
      'Close the open chat, or the new chat being set up, and show the list of chats',
    ),
    Started: { computer: Schema.String, session: Schema.String },
  },
});
