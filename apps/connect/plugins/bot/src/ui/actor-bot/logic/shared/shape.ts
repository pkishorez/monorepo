import { Cause, Effect, Exit, Schema, Stream } from 'effect';
import { Actor } from '@kestack/kabuki';
import {
  clientOf,
  computersOf,
  PluginLinks,
  PluginStatus,
} from '@kestack/connect/plugin';
import { oldToNew, Replica, type Wire } from '@kestack/std-toolkit/replica';
import { BotPlugin } from '../../../../server/rpc/contract/index.ts';
import { Message, Session } from '../../../../server/rpc/bot/contract/index.ts';

export const Computer = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  status: Schema.NullOr(PluginStatus),
  reachable: Schema.Boolean,
});
export type Computer = typeof Computer.Type;

const decodeSession = Schema.decodeUnknownEffect(Session.entity);
export const encodeSession = Schema.encodeEffect(Session.entity);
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
      const bot = yield* clientOf(BotPlugin, key);
      const cursor = after === null ? null : yield* decodeSession(after);
      return bot
        .Sessions({ '>': cursor })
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
        const bot = yield* clientOf(BotPlugin, key);
        const cursor = after === null ? null : yield* decodeMessage(after);
        return bot
          .Messages({ session, '>': cursor })
          .pipe(
            Stream.mapEffect((batch) =>
              Effect.forEach(batch, (each) => encodeMessage(each)),
            ),
          );
      }),
    );

const reachable = ({ key }: { readonly key: string }) =>
  Stream.unwrap(
    Effect.map(computersOf(BotPlugin), (computers) =>
      computers.pipe(
        Stream.map((now) =>
          now.some((each) => each.id === key && each.reachable),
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
    sessions: { schema: Session, sync: oldToNew({ subscribe: sessionsOn }) },
    messages: {
      schema: Message,
      by: 'session',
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
