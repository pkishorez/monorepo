import { Effect, Queue, Stream } from 'effect';
import { project } from '@kestack/ai-toolkit/projection';
import type { Message } from '@kestack/ai-toolkit/projection';
import { connectServerTable } from '../../../db/index.ts';
import type { MessageRecord } from '../../../db/index.ts';
import type { Asked, MessageSaid, Said } from '../contract/index.ts';
import { EVERY_ROW } from './every-row.ts';
import { pictureAt, splitReference, withReferences } from './pictures.ts';
import { promptAsTyped } from './prompt-as-typed.ts';

const { messages } = connectServerTable.entities;

const DIGITS = 12;

const idAfter = (messageId: string | undefined) =>
  `${Number(messageId ?? 0) + 1}`.padStart(DIGITS, '0');

export const say = (chatId: string, said: Said, asked: Asked | null) =>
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
      due: asked?.due ?? null,
      files: asked?.files ?? [],
    });
  });

const messageIn = ({ messageId, record }: MessageRecord) =>
  project({ id: messageId, record: JSON.parse(record) }) ?? null;

const asSent = (message: Message, files: MessageRecord['files']): Message =>
  files.length === 0
    ? withReferences(message)
    : {
        ...message,
        parts: message.parts.map((part) =>
          part.type === 'prompt'
            ? { ...part, text: promptAsTyped(part.text), images: [] }
            : part,
        ),
      };

const drawn = (row: MessageRecord): ReadonlyArray<MessageSaid> => {
  const { due, files } = row;
  const message = messageIn(row);
  return message === null
    ? []
    : [{ due, files, message: asSent(message, files) }];
};

export const readPicture = (chatId: string, reference: string) =>
  Effect.gen(function* () {
    const { messageId, place } = splitReference(reference);
    if (messageId === null) return null;
    const row = yield* messages.get({ chatId, messageId });
    const message = row === null ? null : messageIn(row.value);
    return message === null ? null : pictureAt(message, place);
  });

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
