import { Effect, Queue, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import type { Entity } from '@kestack/std-toolkit/core';
import type { LiveBatch, Session } from '../../../../plugin.ts';
import { sessionOf, withStore } from '../../../tests/world.ts';
import { openReading } from '../real/read/read.ts';

type Batch = ReadonlyArray<Entity<Session>>;

const ids = (batch: Batch) => batch.map(({ value }) => value.id);

const listening = (stream: Stream.Stream<Batch>) =>
  Effect.gen(function* () {
    const batches = yield* Queue.unbounded<Batch>();
    yield* Effect.forkScoped(
      Stream.runForEach(stream, (batch) => Queue.offer(batches, batch)),
    );
    return Queue.take(batches);
  });

describe('the list of Sessions', () => {
  it('starts a fresh replica with the active Sessions only', () =>
    withStore((store) =>
      Effect.gen(function* () {
        const sessions = openReading(store);
        yield* store.sessions.insert(sessionOf('one'));
        yield* store.sessions.insert(sessionOf('old', { settledAt: 5 }));
        yield* store.sessions.insert(sessionOf('two'));
        const next = yield* listening(sessions.list(null));
        expect(ids(yield* next)).toEqual(['one', 'two']);
      }),
    ));

  it('tells a replica when a Session is settled, and again when it is not', () =>
    withStore((store) =>
      Effect.gen(function* () {
        const sessions = openReading(store);
        yield* store.sessions.insert(sessionOf('one'));
        const next = yield* listening(sessions.list(null));
        expect(ids(yield* next)).toEqual(['one']);
        yield* sessions.settle('one');
        const settled = yield* next;
        expect(settled.map(({ value }) => value.settledAt)).toEqual([
          expect.any(Number),
        ]);
        yield* sessions.unsettle('one');
        expect((yield* next).map(({ value }) => value.settledAt)).toEqual([
          null,
        ]);
      }),
    ));

  it('gives a replica that has synced before every change after its cursor', () =>
    withStore((store) =>
      Effect.gen(function* () {
        const sessions = openReading(store);
        const one = yield* store.sessions.insert(sessionOf('one'));
        yield* store.sessions.insert(sessionOf('two'));
        yield* sessions.settle('two');
        const next = yield* listening(sessions.list(one));
        expect(ids(yield* next)).toEqual(['two']);
      }),
    ));

  it('reads Settled Sessions on request, the latest first, a page at a time', () =>
    withStore((store) =>
      Effect.gen(function* () {
        const sessions = openReading(store);
        for (const id of ['a', 'b', 'c', 'd'])
          yield* store.sessions.insert(sessionOf(id));
        yield* sessions.settle('a');
        yield* sessions.settle('c');
        const first = yield* sessions.settled(null);
        expect(ids(first)).toEqual(['c', 'a']);
        expect(yield* sessions.settled(first[0]!)).toHaveLength(1);
      }),
    ));

  it('finds one Session, and refuses one it does not have', () =>
    withStore((store) =>
      Effect.gen(function* () {
        const sessions = openReading(store);
        yield* store.sessions.insert(sessionOf('one', { settledAt: 9 }));
        expect((yield* sessions.one('one')).value.settledAt).toBe(9);
        const missing = yield* Effect.flip(sessions.settle('nope'));
        expect(missing._tag).toBe('SessionNotFound');
      }),
    ));

  it('follows a new Codex Fork live as its own thread once it has one', () =>
    withStore((store) =>
      Effect.gen(function* () {
        const sessions = openReading(store);
        yield* store.sessions.insert(
          sessionOf('parent', { harness: 'codex', native: 'thread-0' }),
        );
        yield* store.sessions.insert(
          sessionOf('fork', {
            harness: 'codex',
            native: null,
            forkedFrom: { session: 'parent', record: 'r0' },
          }),
        );
        const batches = yield* Queue.unbounded<LiveBatch>();
        yield* Effect.forkScoped(
          Stream.runForEach(sessions.live('fork', null), (batch) =>
            Queue.offer(batches, batch),
          ),
        );
        yield* Effect.sleep('10 millis');
        yield* store.sessions.update('fork', { native: 'thread-1' });
        yield* store.records.append('fork', 'codex', {
          _tag: 'Record',
          record: {
            method: 'item/completed',
            params: {
              threadId: 'thread-1',
              turnId: 'turn-1',
              item: { type: 'agentMessage', id: 'm1', text: 'hello' },
            },
          },
        });
        const { messages } = yield* Queue.take(batches);
        expect(messages.map(({ agent, parts }) => ({ agent, parts }))).toEqual([
          {
            agent: null,
            parts: [{ type: 'text', text: 'hello', stream: 'm1' }],
          },
        ]);
      }),
    ));

  it("pages a Session's Messages through its harness's projector", () =>
    withStore((store) =>
      Effect.gen(function* () {
        const sessions = openReading(store);
        yield* store.sessions.insert(sessionOf('one'));
        yield* store.records.append('one', 'code', {
          type: 'prompt',
          text: 'Hi',
          images: [],
        });
        const page = yield* sessions.messages('one', null);
        expect(page.messages.map(({ role }) => role)).toEqual(['user']);
        expect(page.older).toBeNull();
      }),
    ));
});
