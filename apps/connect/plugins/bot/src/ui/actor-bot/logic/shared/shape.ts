import { Cause, Effect, Exit, Schema, Stream } from 'effect';
import { Actor } from '@kestack/kabuki';
import {
  clientOf,
  instancesOf,
  PluginLinks,
  PluginStatus,
} from '@kestack/connect/plugin';
import { oldToNew, Replica, type Wire } from '@kestack/std-toolkit/replica';
import type { InstanceAt } from '@kestack/connect/plugin';
import { BotPlugin, Chat, Message } from '@kestack/connect-plugin-bot/api';

export const instanceKeyOf = (at: InstanceAt) => `${at.computer}/${at.name}`;

export const instanceAt = (key: string): InstanceAt => {
  const at = key.lastIndexOf('/');
  return { computer: key.slice(0, at), name: key.slice(at + 1) };
};

export const Computer = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  status: Schema.NullOr(PluginStatus),
  reachable: Schema.Boolean,
});
export type Computer = typeof Computer.Type;

const decodeSession = Schema.decodeUnknownEffect(Chat.entity);
export const encodeSession = Schema.encodeEffect(Chat.entity);
const decodeMessage = Schema.decodeUnknownEffect(Message.entity);
export const encodeMessage = Schema.encodeEffect(Message.entity);

export const failedOf = (exit: Exit.Exit<unknown, unknown>) => {
  if (Exit.isSuccess(exit)) return null;
  const error = Cause.squash(exit.cause);
  return error instanceof Error ? error.message : String(error);
};

type From = { readonly key: string; readonly after: Wire | null };

const sessionsOn = ({ key, after }: From) =>
  Stream.unwrap(
    Effect.gen(function* () {
      const bot = yield* clientOf(BotPlugin, instanceAt(key));
      const cursor = after === null ? null : yield* decodeSession(after);
      return bot
        .Chats({ '>': cursor })
        .pipe(
          Stream.mapEffect((batch) =>
            Effect.forEach(batch, (each) => encodeSession(each)),
          ),
        );
    }),
  );

const messagesOn =
  (session: string) =>
  ({ key, after }: From) =>
    Stream.unwrap(
      Effect.gen(function* () {
        const bot = yield* clientOf(BotPlugin, instanceAt(key));
        const cursor = after === null ? null : yield* decodeMessage(after);
        return bot
          .Messages({ chat: session, '>': cursor })
          .pipe(
            Stream.mapEffect((batch) =>
              Effect.forEach(batch, (each) => encodeMessage(each)),
            ),
          );
      }),
    );

const reachable = ({ key }: { readonly key: string }) =>
  Stream.unwrap(
    Effect.map(instancesOf(BotPlugin), (instances) =>
      instances.pipe(
        Stream.map((now) =>
          now.some((each) => instanceKeyOf(each) === key && each.reachable),
        ),
        Stream.changes,
      ),
    ),
  );

export const BotReplica = Replica.make('bot', {
  key: Schema.String,
  gate: reachable,
  gcTime: '30 seconds',
  collections: {
    sessions: { schema: Chat, sync: oldToNew({ subscribe: sessionsOn }) },
    messages: {
      schema: Message,
      by: 'chat',
      sync: (session: string) => oldToNew({ subscribe: messagesOn(session) }),
    },
  },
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
