import { Effect, Fiber, Stream } from 'effect';
import type { Scope } from 'effect';
import * as TestClock from 'effect/testing/TestClock';
import { describe, expect, it } from 'vitest';
import type { TabClient } from '../../../rpc/contract/index.ts';
import { KabukiSessions } from '../contract/index.ts';
import type { Line } from '../contract/index.ts';
import { kabukiSessionsLayer } from '../real/index.ts';

const run = <A, E>(effect: Effect.Effect<A, E, KabukiSessions | Scope.Scope>) =>
  Effect.runPromise(
    effect.pipe(
      Effect.provide(kabukiSessionsLayer),
      Effect.scoped,
      Effect.provide(TestClock.layer()),
    ),
  );

const answering = { ping: () => Effect.void } as unknown as TabClient;
const silent = { ping: () => Effect.never } as unknown as TabClient;
const dead = { ping: () => Effect.die('gone') } as unknown as TabClient;

const line = (id: string, client: TabClient): Line => ({
  id,
  name: 'diary',
  app: 'Diary',
  kind: 'Page',
  isOnFakes: false,
  environment: 'localhost:5173',
  url: 'http://localhost:5173/',
  origin: null,
  connectedAt: 0,
  client,
});

const statuses = Effect.map(
  Effect.flatMap(Effect.service(KabukiSessions), (sessions) => sessions.list),
  (list) => list.map(({ name, status }) => [name, status]),
);

describe('KabukiSessions', () => {
  it('refuses a name a page holds and answers for, until it is taken over', () =>
    run(
      Effect.gen(function* () {
        const sessions = yield* KabukiSessions;
        const first = line('first', answering);
        expect(yield* sessions.dial(first, false)).toBe('Connected');
        const ended = yield* Effect.forkChild(sessions.waitEnd(first));
        expect(yield* sessions.dial(line('second', answering), false)).toBe(
          'Taken',
        );
        expect(yield* sessions.dial(line('third', answering), true)).toBe(
          'Connected',
        );
        expect(yield* Fiber.join(ended)).toBe('TakenOver');
        expect(yield* statuses).toEqual([['diary', 'Connected']]);
      }),
    ));

  it('gives the name to the next page at once when the one holding it does not answer within a second', () =>
    run(
      Effect.gen(function* () {
        const sessions = yield* KabukiSessions;
        yield* sessions.dial(line('first', silent), false);
        const dialed = yield* Effect.forkChild(
          sessions.dial(line('second', answering), false),
        );
        yield* TestClock.adjust('1 second');
        expect(yield* Fiber.join(dialed)).toBe('Connected');
      }),
    ));

  it('keeps a page that answers, and loses one that misses two beats, then forgets it after 30 seconds', () =>
    run(
      Effect.gen(function* () {
        const sessions = yield* KabukiSessions;
        yield* sessions.dial(line('first', answering), false);
        yield* TestClock.adjust('1 minute');
        expect(yield* statuses).toEqual([['diary', 'Connected']]);

        yield* sessions.dial(line('second', silent), true);
        yield* TestClock.adjust('19 seconds');
        expect(yield* statuses).toEqual([['diary', 'Connected']]);
        yield* TestClock.adjust('1 second');
        expect(yield* statuses).toEqual([['diary', 'Reconnecting']]);
        yield* TestClock.adjust('29 seconds');
        expect(yield* statuses).toEqual([['diary', 'Reconnecting']]);
        yield* TestClock.adjust('1 second');
        expect(yield* statuses).toEqual([]);
      }),
    ));

  it('is the same Session again when its page dials back while it is Reconnecting', () =>
    run(
      Effect.gen(function* () {
        const sessions = yield* KabukiSessions;
        const first = line('first', answering);
        yield* sessions.dial(first, false);
        yield* sessions.drop(first);
        expect(yield* statuses).toEqual([['diary', 'Reconnecting']]);
        const asked = yield* Effect.forkChild(
          sessions.ask('diary', () => Effect.succeed('answered')),
        );
        yield* TestClock.adjust('5 seconds');
        expect(yield* sessions.dial(line('second', answering), false)).toBe(
          'Connected',
        );
        expect(yield* Fiber.join(asked)).toBe('answered');
        yield* TestClock.adjust('30 seconds');
        expect(yield* statuses).toEqual([['diary', 'Connected']]);
      }),
    ));

  it('fails a call to a name no Session has, or one that does not come back in time', () =>
    run(
      Effect.gen(function* () {
        const sessions = yield* KabukiSessions;
        expect(
          yield* Effect.flip(sessions.ask('diary', () => Effect.void)),
        ).toMatchObject({ _tag: 'KabukiSessionNotFound', available: [] });
        const first = line('first', answering);
        yield* sessions.dial(first, false);
        yield* sessions.drop(first);
        const asked = yield* Effect.forkChild(
          Effect.flip(sessions.ask('diary', () => Effect.void)),
        );
        yield* TestClock.adjust('10 seconds');
        expect(yield* Fiber.join(asked)).toMatchObject({
          _tag: 'KabukiSessionNotFound',
          available: ['diary'],
        });
      }),
    ));

  it('gives the name at once to the next page when the one holding it answers its ping with a defect', () =>
    run(
      Effect.gen(function* () {
        const sessions = yield* KabukiSessions;
        yield* sessions.dial(line('first', dead), false);
        expect(yield* sessions.dial(line('second', answering), false)).toBe(
          'Connected',
        );
      }),
    ));

  it('waits for a name to be Connected, and gives up after the time it is given', () =>
    run(
      Effect.gen(function* () {
        const sessions = yield* KabukiSessions;
        const waiting = yield* Effect.forkChild(
          sessions.waitFor('diary', '5 seconds'),
        );
        yield* TestClock.adjust('1 second');
        yield* sessions.dial(line('first', answering), false);
        expect((yield* Fiber.join(waiting)).name).toBe('diary');

        const late = yield* Effect.forkChild(
          Effect.flip(sessions.waitFor('shop', '5 seconds')),
        );
        yield* TestClock.adjust('5 seconds');
        expect(yield* Fiber.join(late)).toMatchObject({
          _tag: 'KabukiSessionNotFound',
          name: 'shop',
          available: ['diary'],
        });
      }),
    ));

  it('asks a finished stream again only when its page is gone', () =>
    run(
      Effect.gen(function* () {
        const sessions = yield* KabukiSessions;
        yield* sessions.dial(line('first', answering), false);
        let asked = 0;
        const followed = yield* Effect.forkChild(
          sessions
            .follow('diary', () => {
              asked += 1;
              return Stream.make(asked);
            })
            .pipe(Stream.take(2), Stream.runCollect),
        );
        yield* TestClock.adjust('5 seconds');
        expect(asked).toBe(1);
        yield* sessions.dial(line('second', answering), true);
        expect(yield* Fiber.join(followed)).toEqual([1, 2]);
      }),
    ));
});
