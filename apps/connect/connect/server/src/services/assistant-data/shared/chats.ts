import { Effect } from 'effect';
import { connectServerTable } from '../../../db/index.ts';
import type { ChatRecord } from '../contract/index.ts';
import { EVERY_ROW } from './every-row.ts';

const { chats, messages } = connectServerTable.entities;

const LIST = 'all';

const SURE = 'I KNOW WHAT I AM DOING';

export const readChats = Effect.map(
  chats.query('primary', { pk: { list: LIST }, '>=': null }, EVERY_ROW),
  ({ items }) => items.map(({ value }) => value),
);

export const keepChat = (chat: ChatRecord) =>
  Effect.gen(function* () {
    const key = { list: LIST, chatId: chat.chatId } as const;
    const known = yield* chats.get(key);
    yield* known === null ? chats.insert(chat) : chats.getAndUpdate(key, chat);
  });

export const forgetChat = (chatId: string) =>
  Effect.gen(function* () {
    const { items } = yield* messages.query(
      'primary',
      { pk: { chatId }, '>=': null },
      EVERY_ROW,
    );
    yield* Effect.forEach(items, ({ value: { messageId } }) =>
      messages.danger.hardDelete({ chatId, messageId }, SURE),
    );
    yield* chats.danger.hardDelete({ list: LIST, chatId }, SURE);
  });
