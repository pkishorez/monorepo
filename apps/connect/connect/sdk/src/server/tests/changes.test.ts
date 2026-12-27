import { Effect, Fiber, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import { defaultBroadcaster } from '@kestack/std-toolkit/core';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { notesTable } from '../../tests/fixture.ts';
import { changesAfter, liveChanges } from '../changes.ts';
import type { ChangeFeed } from '../changes.ts';

const { notes } = notesTable.entities;

const feed = {
  page: (after: string | null) =>
    notes.query(
      'byUpdate',
      { pk: { book: 'one' }, '>': after === null ? null : { _u: after } },
      { limit: 2 },
    ),
  notices: notes.subscribe({ book: 'one' }),
} satisfies ChangeFeed<unknown, unknown, unknown>;

const run = <A, E>(test: Effect.Effect<A, E, never>) =>
  Effect.runPromise(test.pipe(Effect.timeout('5 seconds')));

const write = (noteId: string, book = 'one') =>
  notes.insert({ noteId, book, text: noteId });

const texts = (
  entities: ReadonlyArray<{ readonly value: { readonly noteId: string } }>,
) => entities.map(({ value }) => value.noteId);

describe('changesAfter', () => {
  it('reads every page after the cursor, in the order they were written', () =>
    run(
      Effect.gen(function* () {
        const first = yield* write('a');
        yield* write('b');
        yield* write('c');
        yield* write('d', 'two');
        expect(texts(yield* changesAfter(feed, null))).toEqual(['a', 'b', 'c']);
        expect(texts(yield* changesAfter(feed, first.meta._u))).toEqual([
          'b',
          'c',
        ]);
      }).pipe(Effect.provide(Memory.bind(notesTable).layer)),
    ));
});

describe('liveChanges', () => {
  it('sends what was there, then each change as it is saved', () =>
    run(
      Effect.gen(function* () {
        yield* write('a');
        const heard = yield* Effect.forkChild(
          Stream.runCollect(Stream.take(liveChanges(feed, null), 2)),
          { startImmediately: true },
        );
        yield* Effect.yieldNow;
        yield* write('b');
        const batches = yield* Fiber.join(heard);
        expect(batches.map(texts)).toEqual([['a'], ['b']]);
      }).pipe(
        Effect.provide(Memory.bind(notesTable).layer),
        Effect.provide(defaultBroadcaster),
      ),
    ));

  it('sends a change saved right after it read what was there', () =>
    run(
      Effect.gen(function* () {
        yield* write('a');
        const written = {
          ...feed,
          page: (after: string | null) =>
            Effect.tap(feed.page(after), () => write('b')),
        };
        const batches = yield* Stream.runCollect(
          Stream.take(liveChanges(written, null), 2),
        );
        expect(batches.map(texts)).toEqual([['a'], ['b']]);
      }).pipe(
        Effect.provide(Memory.bind(notesTable).layer),
        Effect.provide(defaultBroadcaster),
      ),
    ));
});
