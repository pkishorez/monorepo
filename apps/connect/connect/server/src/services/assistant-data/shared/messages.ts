import { Effect, Queue, Stream } from 'effect';
import { project } from '@kestack/ai-toolkit/projection';
import { connectServerTable } from '../../../db/index.ts';
import type { MessageRecord } from '../../../db/index.ts';
import type { MessageSaid, Said } from '../contract/index.ts';
import { EVERY_ROW } from './every-row.ts';

const { messages } = connectServerTable.entities;

const DIGITS = 12;

const idAfter = (messageId: string | undefined) =>
  `${Number(messageId ?? 0) + 1}`.padStart(DIGITS, '0');

export const say = (chatId: string, said: Said, due: number | null) =>
  Effect.gen(function* () {
    const { items } = yield* messages.query(
      'primary',
      { pk: { chatId }, '<=': null },
      { limit: 1 },
    );
    yield* messages.insert({
      chatId,
      messageId: idAfter(items[0]?.value.messageId),
      record: JSON.stringify(said),
      due,
    });
  });

const drawn = ({
  messageId,
  record,
  due,
}: MessageRecord): ReadonlyArray<MessageSaid> => {
  const message = project({ id: messageId, record: JSON.parse(record) });
  return message === null || message === undefined ? [] : [{ due, message }];
};

export const readMessages = (chatId: string, after: string | null) =>
  Stream.unwrap(
    Effect.gen(function* () {
      const heard = yield* Queue.unbounded<MessageRecord>();
      yield* Effect.forkScoped(
        Stream.runForEach(messages.subscribe({ chatId }), ({ value }) =>
          Queue.offer(heard, value),
        ),
        { startImmediately: true },
      );
      const { items } = yield* messages.query(
        'primary',
        after === null
          ? { pk: { chatId }, '>=': null }
          : { pk: { chatId }, '>': { messageId: after } },
        EVERY_ROW,
      );
      return Stream.concat(
        Stream.succeed(items.flatMap(({ value }) => drawn(value))),
        Stream.fromQueue(heard).pipe(
          Stream.map(drawn),
          Stream.filter((message) => message.length > 0),
        ),
      );
    }),
  );
