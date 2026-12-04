import { Effect } from 'effect';
import type { Entity } from '@kestack/std-toolkit/core';
import { DatabaseError, type QueryPage } from '@kestack/std-toolkit/db';
import {
  type Chat,
  ChatNotFound,
  type Message,
} from '../../../../contract/index.ts';
import { type BotTable, botTable } from '../../../db/index.ts';

export type Read<T> = (
  after: Entity<T> | null,
) => Effect.Effect<QueryPage<Entity<T>>, DatabaseError, BotTable>;

export const stored = <A, E, R>(
  effect: Effect.Effect<A, E | DatabaseError, R>,
): Effect.Effect<A, Exclude<E, DatabaseError>, R> =>
  Effect.catchIf(
    effect,
    (error): error is DatabaseError => error instanceof DatabaseError,
    Effect.die,
  ) as Effect.Effect<A, Exclude<E, DatabaseError>, R>;

export const everyAfter = <T>(read: Read<T>, after: Entity<T> | null) =>
  Effect.gen(function* () {
    const found: Array<Entity<T>> = [];
    let cursor = after;
    while (true) {
      const { items, hasMore } = yield* read(cursor);
      found.push(...items);
      cursor = items.at(-1) ?? cursor;
      if (!hasMore || items.length === 0) return found;
    }
  });

const pageAfter = <T>(after: Entity<T> | null) =>
  after === null ? {} : { after };

export const chatsAfter: Read<Chat> = (after) =>
  botTable.chats.query('byUpdate', { pk: {}, '>=': null }, pageAfter(after));

export const messagesAfter =
  (chat: string): Read<Message> =>
  (after) =>
    botTable.messages.query(
      'byUpdate',
      { pk: { chat }, '>=': null },
      pageAfter(after),
    );

export const isLive = <T>({ meta }: Entity<T>) => meta._d !== true;

export const chatOf = (id: string) =>
  Effect.flatMap(botTable.chats.get({ id }), (found) =>
    found === null || !isLive(found)
      ? Effect.fail(new ChatNotFound({ chat: id }))
      : Effect.succeed(found),
  );

export const unstick = (chat: string) =>
  Effect.gen(function* () {
    const messages = yield* everyAfter(messagesAfter(chat), null);
    yield* Effect.forEach(
      messages.filter(
        (message) => isLive(message) && message.value.state === 'streaming',
      ),
      ({ value }) =>
        botTable.messages.getAndUpdate(
          { chat, id: value.id },
          { state: 'cancelled' },
        ),
    );
    yield* botTable.chats.getAndUpdate(
      { id: chat },
      { state: 'idle', problem: null },
    );
  });

export const freeLeftRunning = Effect.gen(function* () {
  const chats = yield* everyAfter(chatsAfter, null);
  yield* Effect.forEach(
    chats.filter((chat) => isLive(chat) && chat.value.state === 'running'),
    ({ value }) => unstick(value.id),
  );
});

export const removeWhole = (chat: string) =>
  Effect.gen(function* () {
    const messages = yield* everyAfter(messagesAfter(chat), null);
    yield* Effect.forEach(messages.filter(isLive), ({ value }) =>
      botTable.messages.delete({ chat, id: value.id }),
    );
    yield* botTable.chats.delete({ id: chat });
  });
