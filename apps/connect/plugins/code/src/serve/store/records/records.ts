import { Clock, Effect, PubSub, Stream } from 'effect';
import { join, type Message } from '@kestack/ai-toolkit/projection';
import { nextUlid } from '@kestack/std-toolkit/core';
import { PAGE, type MessagePage } from '../../../plugin.ts';
import type { Run } from '../entities.ts';
import { type RawRecord, rawRecords, type Writer } from '../table.ts';
import { projected, type Target } from './projection.ts';

const BATCH = 100;

const keepErrors = (_: string, value: unknown) =>
  value instanceof Error
    ? { ...value, message: value.message, name: value.name }
    : value;

export const textOf = (record: unknown): string =>
  JSON.stringify(record, keepErrors);

export const openRecords = (run: Run) =>
  Effect.gen(function* () {
    const appended = yield* PubSub.unbounded<string>();

    const older = (session: string, before: string | null) =>
      run(
        rawRecords.query(
          'primary',
          { pk: { session }, '<': before === null ? null : { id: before } },
          { limit: BATCH },
        ),
      );

    const newer = (session: string, after: string | null) =>
      Effect.gen(function* () {
        const found: Array<RawRecord> = [];
        let cursor = after;
        while (true) {
          const { items, hasMore } = yield* run(
            rawRecords.query(
              'primary',
              { pk: { session }, '>': cursor === null ? null : { id: cursor } },
              { limit: BATCH },
            ),
          );
          found.push(...items.map(({ value }) => value));
          cursor = found.at(-1)?.id ?? cursor;
          if (!hasMore || items.length === 0) return found;
        }
      });

    const page = (
      target: Target,
      before: string | null,
      size: number = PAGE,
    ): Effect.Effect<MessagePage> =>
      Effect.gen(function* () {
        let messages: ReadonlyArray<Message> = [];
        let cursor = before;
        while (true) {
          const { items, hasMore } = yield* older(target.session, cursor);
          const oldestFirst = items.map(({ value }) => value).reverse();
          const first = oldestFirst[0];
          if (first === undefined) return { messages, older: null };
          messages = join([...projected(target, oldestFirst), ...messages]);
          cursor = first.id;
          if (!hasMore) return { messages, older: null };
          if (messages.length >= size) return { messages, older: cursor };
        }
      });

    const follow = (
      target: Target,
      after: string | null,
    ): Stream.Stream<ReadonlyArray<Message>> =>
      Stream.unwrap(
        Effect.map(PubSub.subscribe(appended), (subscription) => {
          let cursor = after;
          const next = Effect.suspend(() =>
            Effect.map(newer(target.session, cursor), (found) => {
              cursor = found.at(-1)?.id ?? cursor;
              return projected(target, found);
            }),
          );
          return Stream.concat(
            Stream.fromEffect(next),
            Stream.fromSubscription(subscription).pipe(
              Stream.filter((session) => session === target.session),
              Stream.mapEffect(() => next),
              Stream.filter((messages) => messages.length > 0),
            ),
          );
        }),
      );

    const append = (session: string, writer: Writer, record: unknown) =>
      Effect.gen(function* () {
        const id = yield* nextUlid;
        const at = yield* Clock.currentTimeMillis;
        const kept = yield* run(
          rawRecords.insert({
            id,
            session,
            writer,
            record: textOf(record),
            at,
          }),
        );
        yield* PubSub.publish(appended, session);
        return kept.value;
      });

    return { append, page, follow };
  });

export type Records = Effect.Success<ReturnType<typeof openRecords>>;
