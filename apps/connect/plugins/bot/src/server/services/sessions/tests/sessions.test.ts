import { Effect, Fiber, Layer, Option, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import type { Entity } from '@kestack/std-toolkit/core';
import type { StdTableService } from '@kestack/std-toolkit/db';
import { Memory } from '@kestack/std-toolkit/db/memory';
import type { Message } from '../../../rpc/bot/contract/index.js';
import { hostOf } from '../../../tests/world.js';
import { Agent, AgentFailed } from '../../agent/contract/index.js';
import { fakeAgent } from '../../agent/fake/index.js';
import { mcpsLive } from '../../mcps/real/index.js';
import { Sessions } from '../contract/index.js';
import { botTable, sessionsOver, titleOf } from '../real/index.js';
import { messageRecords, sessionRecords } from '../real/table.js';

const failingAgent = Layer.succeed(
  Agent,
  Agent.of({
    run: () =>
      Stream.fail(new AgentFailed({ problem: 'Claude Code is not installed' })),
    cancel: () => Effect.void,
  }),
);

const run = <A, E>(
  effect: Effect.Effect<A, E, Sessions | StdTableService<'bot'>>,
  agent: Layer.Layer<Agent> = fakeAgent,
) => {
  const table = Memory.make(botTable).layer;
  return Effect.runPromise(
    effect.pipe(
      Effect.provide(
        sessionsOver(table).pipe(
          Layer.provideMerge(table),
          Layer.provide(Layer.mergeAll(mcpsLive, agent)),
          Layer.provide(hostOf()),
        ),
      ),
      Effect.scoped,
    ) as Effect.Effect<A, E>,
  );
};

const settled = (session: string) =>
  Effect.flatMap(Sessions, (sessions) =>
    sessions.messages(session, null).pipe(
      Stream.scan(
        () => new Map<string, Entity<Message>>(),
        (seen, batch) =>
          new Map([...seen, ...batch.map((m) => [m.value.id, m] as const)]),
      ),
      Stream.takeUntil((seen) =>
        [...seen.values()].some(
          ({ value }) =>
            value.role === 'assistant' && value.state !== 'streaming',
        ),
      ),
      Stream.runLast,
      Effect.map((last) =>
        [...Option.getOrThrow(last).values()]
          .map(({ value }) => value)
          .sort((a, b) => a.createdAt - b.createdAt),
      ),
    ),
  );

describe('Sessions', () => {
  it('answers with every Session changed after the cursor, an empty batch when none, then each change', () =>
    run(
      Effect.gen(function* () {
        const sessions = yield* Sessions;
        yield* sessions.create('one', []);
        yield* sessions.create('two', []);
        const [first] = yield* Stream.runCollect(
          Stream.take(sessions.sessions(null), 1),
        );
        expect(first!.map(({ value }) => value.id)).toEqual(['one', 'two']);
        expect(first!.map(({ value }) => value.title)).toEqual([
          'New chat',
          'New chat',
        ]);
        const newest = first!.at(-1)!;
        const later = yield* Effect.forkChild(
          Stream.runCollect(Stream.take(sessions.sessions(newest), 3)),
        );
        yield* Effect.sleep('10 millis');
        yield* sessions.create('three', []);
        yield* sessions.setMcps('one', [{ computer: 'ada', plugin: 'todos' }]);
        const batches = yield* Fiber.join(later);
        expect(
          batches.map((batch) => batch.map(({ value }) => value.id)),
        ).toEqual([[], ['three'], ['one']]);
        expect(batches[2]![0]!.value.mcps).toEqual([
          { computer: 'ada', plugin: 'todos' },
        ]);
      }),
    ));

  it('makes a Session once for its id', () =>
    run(
      Effect.gen(function* () {
        const sessions = yield* Sessions;
        const made = yield* sessions.create('one', []);
        const again = yield* sessions.create('one', [
          { computer: 'ada', plugin: 'todos' },
        ]);
        expect(again).toEqual(made);
        expect(made.value.state).toBe('idle');
      }),
    ));

  it('writes the user Message, streams the reply to done, and titles the Session from the first one', () =>
    run(
      Effect.gen(function* () {
        const sessions = yield* Sessions;
        yield* sessions.create('one', []);
        const sent = yield* sessions.send(
          'one',
          'm1',
          'Hello there\nsecond line',
        );
        expect(sent.value).toMatchObject({
          role: 'user',
          state: 'done',
          parts: [{ _tag: 'Text', text: 'Hello there\nsecond line' }],
        });
        const [running] = yield* Stream.runCollect(
          Stream.take(sessions.sessions(null), 1),
        );
        expect(running![0]!.value).toMatchObject({
          state: 'running',
          title: 'Hello there',
        });
        const streamed = yield* Stream.runCollect(
          sessions.messages('one', null).pipe(
            Stream.flattenIterable,
            Stream.filter(({ value }) => value.role === 'assistant'),
            Stream.takeUntil(({ value }) => value.state !== 'streaming'),
          ),
        );
        expect(streamed.length).toBeGreaterThan(2);
        expect(streamed[0]!.value.state).toBe('streaming');
        const done = streamed.at(-1)!.value;
        expect(done.state).toBe('done');
        expect(done.parts).toEqual([
          {
            _tag: 'Text',
            text: expect.stringContaining('You said “Hello there'),
          },
        ]);
        const [after] = yield* Stream.runCollect(
          Stream.take(sessions.sessions(null), 1),
        );
        expect(after![0]!.value).toMatchObject({
          state: 'idle',
          problem: null,
        });
        yield* sessions.send('one', 'm2', 'Another one');
        yield* Effect.sleep('10 millis');
        const [titled] = yield* Stream.runCollect(
          Stream.take(sessions.sessions(null), 1),
        );
        expect(titled![0]!.value.title).toBe('Hello there');
      }),
    ));

  it('shows a Tool part naming the first picked MCP, calling nothing', () =>
    run(
      Effect.gen(function* () {
        const sessions = yield* Sessions;
        yield* sessions.create('one', [{ computer: 'bob', plugin: 'todos' }]);
        yield* Effect.sleep('10 millis');
        yield* sessions.send('one', 'm1', 'What is on my list?');
        const [, reply] = yield* settled('one');
        expect(reply!.parts[0]).toMatchObject({
          _tag: 'Tool',
          computer: 'bob',
          plugin: 'todos',
          output: expect.stringContaining('calls nothing'),
        });
      }),
    ));

  it('refuses a Send while the Session runs, and one to a Session it does not have', () =>
    run(
      Effect.gen(function* () {
        const sessions = yield* Sessions;
        yield* sessions.create('one', []);
        yield* sessions.send('one', 'm1', 'Hello');
        const busy = yield* Effect.flip(sessions.send('one', 'm2', 'Again'));
        expect(busy._tag).toBe('SessionBusy');
        const again = yield* sessions.send('one', 'm1', 'Hello');
        expect(again.value.id).toBe('m1');
        const missing = yield* Effect.flip(sessions.send('nope', 'm3', 'Hi'));
        expect(missing._tag).toBe('SessionNotFound');
      }),
    ));

  it('cancels a reply where it is, and the Session takes the next Send', () =>
    run(
      Effect.gen(function* () {
        const sessions = yield* Sessions;
        yield* sessions.create('one', []);
        yield* sessions.send('one', 'm1', 'Hello');
        yield* Effect.sleep('100 millis');
        yield* sessions.cancel('one');
        const [, reply] = yield* settled('one');
        expect(reply!.state).toBe('cancelled');
        expect(reply!.parts.length).toBe(1);
        const [now] = yield* Stream.runCollect(
          Stream.take(sessions.sessions(null), 1),
        );
        expect(now![0]!.value.state).toBe('idle');
        yield* sessions.send('one', 'm2', 'Hello again');
      }),
    ));

  it('frees a Session left running with no reply running, cancelling the reply it left', () =>
    run(
      Effect.gen(function* () {
        const sessions = yield* Sessions;
        yield* sessions.create('one', []);
        yield* sessionRecords.getAndUpdate({ id: 'one' }, { state: 'running' });
        yield* messageRecords.insert({
          id: 'r1',
          session: 'one',
          role: 'assistant',
          parts: [],
          state: 'streaming',
          createdAt: 1,
        });
        yield* sessions.cancel('one');
        const [now] = yield* Stream.runCollect(
          Stream.take(sessions.sessions(null), 1),
        );
        expect(now![0]!.value.state).toBe('idle');
        const [reply] = yield* settled('one');
        expect(reply!.state).toBe('cancelled');
        yield* sessions.send('one', 'm1', 'Hello again');
      }),
    ));

  it('fails the Session with the problem when the agent fails', () =>
    run(
      Effect.gen(function* () {
        const sessions = yield* Sessions;
        yield* sessions.create('one', []);
        yield* sessions.send('one', 'm1', 'Hello');
        const [, reply] = yield* settled('one');
        expect(reply!.state).toBe('failed');
        const [now] = yield* Stream.runCollect(
          Stream.take(sessions.sessions(null), 1),
        );
        expect(now![0]!.value).toMatchObject({
          state: 'failed',
          problem: 'Claude Code is not installed',
        });
      }),
      failingAgent,
    ));

  it('titles a Session from the first line, cut near 60 characters', () => {
    expect(titleOf('  Plan the week  \nthen more')).toBe('Plan the week');
    const long = titleOf('a'.repeat(100));
    expect(long.length).toBe(60);
    expect(long.endsWith('…')).toBe(true);
  });
});
