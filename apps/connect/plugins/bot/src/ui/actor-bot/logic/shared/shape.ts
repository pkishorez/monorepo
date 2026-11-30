import { Cause, Effect, Exit, Queue, Schema, Stream } from 'effect';
import { Actor } from '@kestack/kabuki';
import {
  clientOf,
  instancesOf,
  PluginLinks,
  PluginStatus,
  type InstanceAt,
} from '@kestack/connect/plugin';
import {
  oldToNew,
  Replica,
  Store,
  type Wire,
} from '@kestack/std-toolkit/replica';
import { BotPlugin, Chat, Message } from '@kestack/connect-plugin-bot/api';

export const keyOf = (at: InstanceAt) => `${at.computer}/${at.name}`;

export const instanceAt = (key: string): InstanceAt => {
  const at = key.lastIndexOf('/');
  return { computer: key.slice(0, at), name: key.slice(at + 1) };
};

const decodeChat = Schema.decodeUnknownEffect(Chat.entity);
export const encodeChat = Schema.encodeEffect(Chat.entity);
const decodeMessage = Schema.decodeUnknownEffect(Message.entity);
export const encodeMessage = Schema.encodeEffect(Message.entity);

export const failedOf = (exit: Exit.Exit<unknown, unknown>) => {
  if (Exit.isSuccess(exit)) return null;
  const error = Cause.squash(exit.cause);
  return error instanceof Error ? error.message : String(error);
};

type From = { readonly key: string; readonly after: Wire | null };

const chatsOn = ({ key, after }: From) =>
  Stream.unwrap(
    Effect.gen(function* () {
      const bot = yield* clientOf(BotPlugin, instanceAt(key));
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
        const bot = yield* clientOf(BotPlugin, instanceAt(key));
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

const onlineNow = () =>
  typeof navigator === 'undefined' || navigator.onLine !== false;

export const onlineChanges: Stream.Stream<boolean> =
  typeof window === 'undefined'
    ? Stream.concat(Stream.make(true), Stream.never)
    : Stream.callback<boolean>((queue) =>
        Effect.acquireRelease(
          Effect.sync(() => {
            const told = () => void Queue.offerUnsafe(queue, onlineNow());
            told();
            window.addEventListener('online', told);
            window.addEventListener('offline', told);
            return told;
          }),
          (told) =>
            Effect.sync(() => {
              window.removeEventListener('online', told);
              window.removeEventListener('offline', told);
            }),
        ),
      ).pipe(Stream.changes);

const reachable = ({ key }: { readonly key: string }) =>
  Stream.unwrap(
    Effect.map(instancesOf(BotPlugin), (lists) =>
      Stream.zipLatest(
        lists.pipe(
          Stream.map(({ instances }) =>
            instances.some((each) => keyOf(each) === key && each.reachable),
          ),
        ),
        onlineChanges,
      ).pipe(
        Stream.map(([open, online]) => open && online),
        Stream.changes,
      ),
    ),
  );

export const BotReplica = Replica.make('bot', {
  key: Schema.String,
  gate: reachable,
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

export const Instance = Schema.Struct({
  computer: Schema.String,
  computerName: Schema.String,
  name: Schema.String,
  status: Schema.NullOr(PluginStatus),
  reachable: Schema.Boolean,
});
export type Instance = typeof Instance.Type;

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const BotShape = Actor.define('Bot', {
  description:
    "The bot Plugin's screen: the chats of every bot Instance in a sidebar, saved on this device, one chat open beside them, and a new chat.",
  requires: [PluginLinks, Store],
  props: Schema.Struct({ initial: Schema.String }),
  model: {
    instances: Schema.Array(Instance),
    savedAt: Schema.NullOr(Schema.Finite),
    heard: Schema.Boolean,
    online: Schema.Boolean,
    drawer: Schema.Boolean,
    starting: Schema.NullOr(Schema.String),
    dropped: Schema.Array(Schema.String),
  },
  state: Schema.TaggedUnion({
    Idle: {},
    Chatting: { key: Schema.String, chat: Schema.String },
  }),
  message: {
    InstancesHeard: {
      instances: Schema.Array(Instance),
      savedAt: Schema.Finite,
      live: Schema.Boolean,
    },
    ConnectionChanged: { online: Schema.Boolean },
    Dropped: { keys: Schema.Array(Schema.String) },
    DrawerChanged: asked(
      { open: Schema.Boolean },
      'Open or shut the Chats drawer, on a phone',
    ),
    ChatOpened: { key: Schema.String, chat: Schema.String },
    NewChatOpened: asked(
      { id: Schema.String },
      'Set up a new chat, named by this fresh id; its Instance and MCPs are picked next',
    ),
    NewChatClosed: {},
    Started: { key: Schema.String, chat: Schema.String },
    ChatGone: {},
    UpAsked: asked({}, 'Leave the chats for the Connect home screen'),
    SettingsAsked: asked({}, 'Open Settings'),
  },
  emits: { Upped: {}, SettingsOpened: {} },
});
