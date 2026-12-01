import { Cause, Effect, Exit, Schema, Stream } from 'effect';
import { Page } from '@kestack/kabuki/routing';
import { atOf, PluginLinks, PluginUi } from '@kestack/connect/plugin/ui';
import {
  oldToNew,
  Replica,
  Store,
  type Wire,
} from '@kestack/std-toolkit/replica';
import { BotPlugin, Chat, Message } from '@kestack/connect-plugin-bot/api';

const decodeChat = Schema.decodeUnknownEffect(Chat.entity);
export const encodeChat = Schema.encodeEffect(Chat.entity);
const decodeMessage = Schema.decodeUnknownEffect(Message.entity);
export const encodeMessage = Schema.encodeEffect(Message.entity);

export const failedOf = (exit: Exit.Exit<unknown, unknown>) => {
  if (Exit.isSuccess(exit)) return null;
  const error = Cause.squash(exit.cause);
  return error instanceof Error ? error.message : String(error);
};

export class Unreachable extends Error {
  constructor() {
    super('Couldn’t reach its Computer, so nothing changed. Try again.');
  }
}

export const botAt = (key: string) =>
  Effect.flatMap(PluginUi.rpc(BotPlugin), (rpc) => rpc.at(atOf(key))).pipe(
    Effect.flatMap((bot) =>
      bot === null ? Effect.fail(new Unreachable()) : Effect.succeed(bot),
    ),
  );

type From = { readonly key: string; readonly after: Wire | null };

const chatsOn = ({ key, after }: From) =>
  Stream.unwrap(
    Effect.gen(function* () {
      const bot = yield* botAt(key);
      const cursor = after === null ? null : yield* decodeChat(after);
      return bot
        .Chats({ '>': cursor })
        .pipe(
          Stream.mapEffect((batch) =>
            Effect.forEach(batch, (each) => encodeChat(each)),
          ),
        );
    }),
  );

const messagesOn =
  (chat: string) =>
  ({ key, after }: From) =>
    Stream.unwrap(
      Effect.gen(function* () {
        const bot = yield* botAt(key);
        const cursor = after === null ? null : yield* decodeMessage(after);
        return bot
          .Messages({ chat, '>': cursor })
          .pipe(
            Stream.mapEffect((batch) =>
              Effect.forEach(batch, (each) => encodeMessage(each)),
            ),
          );
      }),
    );

export const BotReplica = Replica.make('bot', {
  key: Schema.String,
  gate: PluginUi.gate(BotPlugin),
  gcTime: '30 seconds',
  collections: {
    chats: { schema: Chat, sync: oldToNew({ subscribe: chatsOn }) },
    messages: {
      schema: Message,
      by: 'chat',
      sync: (chat: string) => oldToNew({ subscribe: messagesOn(chat) }),
    },
  },
});

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const ChatPage = Page.define({
  description:
    'One chat with Claude Code on one bot Instance, as this device saved it.',
  path: '/:computer/:name/:chat',
  params: {
    computer: Schema.String,
    name: Schema.String,
    chat: Schema.String,
  },
});

export const BotShape = Page.define({
  description:
    'The bot Plugin: the chats of every bot Instance, saved on this device, one section per Instance, each chat a page under it, and a new chat.',
  path: PluginUi.path(BotPlugin),
  requires: [PluginLinks, Store],
  pages: { Chat: ChatPage },
  data: { instances: PluginUi.instances },
  model: {
    starting: Schema.NullOr(Schema.String),
    beside: Schema.Boolean,
    dropped: Schema.Array(Schema.String),
  },
  message: {
    NewChatOpened: asked(
      { id: Schema.String, beside: Schema.Boolean },
      'Set up a new chat, named by this fresh id; its Instance and tools are picked next. `beside` says a chat is open beside this list, which the new chat then takes the place of',
    ),
    NewChatClosed: {},
    Started: { key: Schema.String, chat: Schema.String },
    UpAsked: asked({}, 'Leave bot for the Connect home screen'),
    Dropped: { keys: Schema.Array(Schema.String) },
  },
});
