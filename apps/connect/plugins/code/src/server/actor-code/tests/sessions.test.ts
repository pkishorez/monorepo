import { Effect, Queue, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import type { Entity } from '@kestack/std-toolkit/core';
import type { LiveBatch, Session } from '../../../contract/index.ts';
import { records, sessions } from '../../db/index.ts';
import { sessionOf } from '../../tests/world.ts';
import { inCode } from './code.ts';

type Batch = ReadonlyArray<Entity<Session>>;

const ids = (batch: Batch) => batch.map(({ value }) => value.id);

const listening = <E>(stream: Stream.Stream<Batch, E>) =>
  Effect.gen(function* () {
    const batches = yield* Queue.unbounded<Batch>();
    yield* Effect.forkScoped(
      Stream.runForEach(stream, (batch) => Queue.offer(batches, batch)),
    );
    return Queue.take(batches);
  });

describe('the list of Sessions', () => {
  it('starts a fresh replica with the active Sessions only', () =>
    inCode(({ code }) =>
      Effect.gen(function* () {
        yield* sessions.insert(sessionOf('one'));
        yield* sessions.insert(sessionOf('old', { settledAt: 5 }));
        yield* sessions.insert(sessionOf('two'));
        const next = yield* listening(code.sessions({ after: null }));
        expect(ids(yield* next)).toEqual(['one', 'two']);
      }),
    ));

  it('tells a replica when a Session is settled, and again when it is not', () =>
    inCode(({ code }) =>
      Effect.gen(function* () {
        yield* sessions.insert(sessionOf('one'));
        const next = yield* listening(code.sessions({ after: null }));
        expect(ids(yield* next)).toEqual(['one']);
        yield* code.settle({ session: 'one' });
        const settled = yield* next;
        expect(settled.map(({ value }) => value.settledAt)).toEqual([
          expect.any(Number),
        ]);
        yield* code.unsettle({ session: 'one' });
        expect((yield* next).map(({ value }) => value.settledAt)).toEqual([
          null,
        ]);
      }),
    ));

  it('gives a replica that has synced before every change after its cursor', () =>
    inCode(({ code }) =>
      Effect.gen(function* () {
        const one = yield* sessions.insert(sessionOf('one'));
        yield* sessions.insert(sessionOf('two'));
        yield* code.settle({ session: 'two' });
        const next = yield* listening(code.sessions({ after: one }));
        expect(ids(yield* next)).toEqual(['two']);
      }),
    ));

  it('reads Settled Sessions on request, the latest first, a page at a time', () =>
    inCode(({ code }) =>
      Effect.gen(function* () {
        for (const id of ['a', 'b', 'c', 'd'])
          yield* sessions.insert(sessionOf(id));
        yield* code.settle({ session: 'a' });
        yield* code.settle({ session: 'c' });
        const first = yield* code.settledSessions({ before: null });
        expect(ids(first)).toEqual(['c', 'a']);
        expect(yield* code.settledSessions({ before: first[0]! })).toHaveLength(
          1,
        );
      }),
    ));

  it('finds one Session, and refuses one it does not have', () =>
    inCode(({ code }) =>
      Effect.gen(function* () {
        yield* sessions.insert(sessionOf('one', { settledAt: 9 }));
        expect((yield* code.session({ session: 'one' })).value.settledAt).toBe(
          9,
        );
        const missing = yield* Effect.flip(code.settle({ session: 'nope' }));
        expect(missing._tag).toBe('SessionNotFound');
      }),
    ));

  it('follows a new Codex Fork live as its own thread once it has one', () =>
    inCode(({ code, tell }) =>
      Effect.gen(function* () {
        yield* sessions.insert(
          sessionOf('parent', { harness: 'codex', native: 'thread-0' }),
        );
        yield* sessions.insert(
          sessionOf('fork', {
            harness: 'codex',
            native: null,
            forkedFrom: { session: 'parent', record: 'r0' },
          }),
        );
        const batches = yield* Queue.unbounded<LiveBatch>();
        yield* Effect.forkScoped(
          Stream.runForEach(
            code.liveMessages({ session: 'fork', after: null }),
            (batch) => Queue.offer(batches, batch),
          ),
        );
        yield* Effect.sleep('10 millis');
        yield* sessions.update('fork', { native: 'thread-1' });
        yield* records.append('fork', 'codex', {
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
        yield* tell({ _tag: 'Wrote', session: 'fork' });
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
    inCode(({ code }) =>
      Effect.gen(function* () {
        yield* sessions.insert(sessionOf('one'));
        yield* records.append('one', 'code', {
          type: 'prompt',
          text: 'Hi',
          images: [],
        });
        const page = yield* code.messages({ session: 'one', before: null });
        expect(page.messages.map(({ role }) => role)).toEqual(['user']);
        expect(page.older).toBeNull();
      }),
    ));
});
