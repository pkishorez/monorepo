import { eq } from '@tanstack/db';
import { Effect, Schema, Stream } from 'effect';
import {
  ChatEvent,
  ChatInfo,
  ChoicesComputer,
} from '@kestack/connect-plugin-contract/shared';
import { Partition, Replica, Sync } from '@kestack/replica-toolkit';
import { Host } from '../services/host/contract/index.js';
import { ComputerGroup } from './connect.js';

const BATCH = 200;

const EVERY = '50 millis';

const ChatRow = Schema.Struct({
  id: Schema.String,
  chat: Schema.String,
  seq: Schema.Finite,
  event: ChatEvent,
});
type ChatRow = typeof ChatRow.Type;

const ChatAt = Schema.Struct({
  computer: Schema.String,
  chat: Schema.String,
});

const returned = Effect.callback<void>((resume) => {
  const { document } = globalThis;
  const seen = () => {
    if (document.visibilityState === 'visible') resume(Effect.void);
  };
  document?.addEventListener('visibilitychange', seen);
  return Effect.sync(() =>
    document?.removeEventListener('visibilitychange', seen),
  );
});

const known = Schema.is(ChatEvent);

const opened = (computer: string, chat: string) =>
  Stream.unwrap(
    Effect.map(Host, ({ agent }) => agent.open({ computer, chat })),
  ).pipe(
    Stream.mapError(({ why }) => new Error(why)),
    Stream.filter(known),
    Stream.zipWithIndex,
    Stream.map(([event, seq]): ChatRow => ({
      id: `${chat}/${seq}`,
      chat,
      seq,
      event,
    })),
    Stream.groupedWithin(BATCH, EVERY),
    Stream.interruptWhen(returned),
  );

export const ChatRows = Replica.collection('chats', {
  group: ComputerGroup,
  schema: ChatRow,
  id: 'id',
  version: (row) => row.seq,
  gcTime: '30 seconds',
  partitions: [
    Partition.by<'chat', { readonly computer: string }, ChatRow, Host>(
      ['chat'],
      ({ computer, chat }) =>
        Sync.oldToNew<ChatRow, Host>({
          fetch: () => Effect.succeed([]),
          subscribe: () => opened(computer, chat),
        }),
    ),
  ],
});

export const ChatLog = Replica.query('Connect.ChatLog', {
  requires: { rows: ChatRows },
  args: ChatAt,
  query:
    ({ computer, chat }, { rows }) =>
    (q) =>
      q
        .from({ row: rows.at({ computer }) })
        .where(({ row }) => eq(row.chat, chat))
        .orderBy(({ row }) => row.seq),
});

const asked = <A>(
  ask: (agent: Host['Service']['agent']) => Effect.Effect<A, { why: string }>,
) =>
  Effect.flatMap(Host, ({ agent }) => ask(agent)).pipe(
    Effect.mapError(({ why }) => new Error(why)),
  );

export const ChatList = Replica.single('chat-list', {
  schema: Schema.Struct({ chats: Schema.Array(ChatInfo) }),
  fetch: () =>
    asked((agent) => Effect.map(agent.chats, (chats) => ({ chats }))),
  staleTime: '30 seconds',
});

export const AgentChoices = Replica.single('agent-choices', {
  schema: Schema.Struct({ computers: Schema.Array(ChoicesComputer) }),
  fetch: () =>
    asked((agent) => Effect.map(agent.choices, (computers) => ({ computers }))),
  staleTime: '30 seconds',
});
