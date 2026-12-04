import { Clock, Effect } from 'effect';
import { join, type Message } from '@kestack/ai-toolkit/projection';
import { type Entity, nextUlid } from '@kestack/std-toolkit/core';
import type { QueryPage } from '@kestack/std-toolkit/db';
import { PAGE, type MessagePage, WHOLE } from '../../contract/index.ts';
import type { RawRecord, Writer } from './raw-record.ts';
import { type CodeTable, codeTable } from './table.ts';
import type { Appended, Segment } from './types.ts';
import { projected } from './projection.ts';
import { stored as run } from './rows.ts';

const BATCH = 100;

const keepErrors = (_: string, value: unknown) =>
  value instanceof Error
    ? { ...value, message: value.message, name: value.name }
    : value;

export const textOf = (record: unknown): string =>
  JSON.stringify(record, keepErrors);

const older = (session: string, before: string | null) =>
  run(
    codeTable.records.query(
      'primary',
      { pk: { session }, '<': before === null ? null : { id: before } },
      { limit: BATCH },
    ),
  );

const olderIn = ({ target, upTo }: Segment, before: string | null) =>
  upTo === null || (before !== null && before <= upTo)
    ? older(target.session, before)
    : run(
        codeTable.records.query(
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
        codeTable.records.query(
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
): Effect.Effect<MessagePage, never, CodeTable> =>
  Effect.gen(function* () {
    let messages: ReadonlyArray<Message> = [];
    let cursor = before;
    let newest: string | null = null;
    for (const [index, segment] of chain.entries()) {
      const last = index === chain.length - 1;
      while (true) {
        const { items, hasMore } = yield* olderIn(segment, cursor);
        const oldestFirst = items.map(({ value }) => value).reverse();
        const first = oldestFirst[0];
        if (first === undefined) break;
        if (before === null && index === 0 && newest === null)
          newest = oldestFirst.at(-1)?.id ?? null;
        messages = join([
          ...projected(segment.target, oldestFirst),
          ...messages,
        ]);
        cursor = first.id;
        if (messages.length >= size)
          return {
            messages,
            older: last && !hasMore ? null : cursor,
            newest,
          };
        if (!hasMore) break;
      }
    }
    return { messages, older: null, newest };
  });

const get = (session: string, id: string) =>
  Effect.map(run(codeTable.records.get({ session, id })), (found) =>
    found === null ? null : found.value,
  );

const findLast = (
  session: string,
  keep: (record: RawRecord) => boolean,
): Effect.Effect<RawRecord | null, never, CodeTable> =>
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

const whole = (chain: ReadonlyArray<Segment>, id: string) =>
  Effect.gen(function* () {
    for (const { target, upTo } of chain) {
      if (upTo !== null && id > upTo) continue;
      const found = yield* get(target.session, id);
      if (found !== null)
        return projected(target, [found], WHOLE).at(0) ?? null;
    }
    return null;
  });

const append = (session: string, writer: Writer, record: unknown) =>
  Effect.gen(function* () {
    const id = yield* nextUlid;
    const at = yield* Clock.currentTimeMillis;
    const kept = yield* run(
      codeTable.records.insert({
        id,
        session,
        writer,
        record: textOf(record),
        at,
      }),
    );
    return kept.value;
  });

const appendAll = (session: string, rows: ReadonlyArray<Appended>) =>
  Effect.forEach(
    Array.from({ length: Math.ceil(rows.length / BATCH) }, (_, at) =>
      rows.slice(at * BATCH, (at + 1) * BATCH),
    ),
    (chunk) =>
      run(
        Effect.gen(function* () {
          const ops = yield* Effect.forEach(chunk, ({ writer, record, at }) =>
            Effect.flatMap(nextUlid, (id) =>
              codeTable.records.insertOp({
                id,
                session,
                writer,
                record: textOf(record),
                at,
              }),
            ),
          );
          yield* codeTable.transact(ops);
        }),
      ),
    { discard: true },
  );

const removeAll = (session: string) =>
  Effect.flatMap(newer(session, null), (found) =>
    Effect.forEach(
      found,
      ({ id }) =>
        run(
          codeTable.records.hardDelete(
            { session, id },
            'I KNOW WHAT I AM DOING',
          ),
        ),
      { discard: true },
    ),
  );

export const records = {
  append,
  appendAll,
  page,
  newer,
  whole,
  get,
  findLast,
  removeAll,
};
