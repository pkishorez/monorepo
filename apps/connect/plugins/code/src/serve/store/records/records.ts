import { Clock, Effect, PubSub, Stream } from 'effect';
import { join, type Message } from '@kestack/ai-toolkit/projection';
import { type Entity, nextUlid } from '@kestack/std-toolkit/core';
import type { QueryPage } from '@kestack/std-toolkit/db';
import { PAGE, type MessagePage } from '../../../plugin.ts';
import type { Run } from '../entities.ts';
import { type RawRecord, rawRecords, type Writer } from '../table.ts';
import { projected, type Target } from './projection.ts';

export interface Segment {
  readonly target: Target;
  readonly upTo: string | null;
}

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

    const olderIn = ({ target, upTo }: Segment, before: string | null) =>
      upTo === null || (before !== null && before <= upTo)
        ? older(target.session, before)
        : run(
            rawRecords.query(
              'primary',
              { pk: { session: target.session }, '<=': { id: upTo } },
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
      chain: ReadonlyArray<Segment>,
      before: string | null,
      size: number = PAGE,
    ): Effect.Effect<MessagePage> =>
      Effect.gen(function* () {
        let messages: ReadonlyArray<Message> = [];
        let cursor = before;
        for (const [index, segment] of chain.entries()) {
          const last = index === chain.length - 1;
          while (true) {
            const { items, hasMore } = yield* olderIn(segment, cursor);
            const oldestFirst = items.map(({ value }) => value).reverse();
            const first = oldestFirst[0];
            if (first === undefined) break;
            messages = join([
              ...projected(segment.target, oldestFirst),
              ...messages,
            ]);
            cursor = first.id;
            if (messages.length >= size)
              return { messages, older: last && !hasMore ? null : cursor };
            if (!hasMore) break;
          }
        }
        return { messages, older: null };
      });

    const get = (session: string, id: string) =>
      Effect.map(run(rawRecords.get({ session, id })), (found) =>
        found === null ? null : found.value,
      );

    const findLast = (
      session: string,
      keep: (record: RawRecord) => boolean,
    ): Effect.Effect<RawRecord | null> =>
      Effect.gen(function* () {
        let cursor: string | null = null;
        while (true) {
          const { items, hasMore }: QueryPage<Entity<RawRecord>> = yield* older(
            session,
            cursor,
          );
          const found = items.find(({ value }) => keep(value));
          if (found !== undefined) return found.value;
          cursor = items.at(-1)?.value.id ?? cursor;
          if (!hasMore || items.length === 0) return null;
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

    return { append, page, follow, get, findLast };
  });

export type Records = Effect.Success<ReturnType<typeof openRecords>>;
