import { expect, it } from '@effect/vitest';
import { Effect, Queue, Stream } from 'effect';
import type { AgentError } from '../index.ts';
import { makeCore } from '../agent.ts';
import { Step } from '../adapters/index.ts';
import type { Adapter } from '../adapters/index.ts';
import { ending, listen, still } from './kit.ts';

const session = 'one';

const scripted = Effect.gen(function* () {
  const run = yield* Queue.unbounded<Step, AgentError>();
  const steer = yield* Queue.unbounded<Step, AgentError>();
  const adapter = {
    harness: 'claude',
    start: () => Stream.fromQueue(run),
    send: () => Stream.fromQueue(steer),
    close: () => Effect.void,
    listen: Effect.succeed(Stream.never),
  } as unknown as Adapter<'claude'>;
  const service = yield* makeCore(adapter);
  const log = yield* listen(service);
  yield* Queue.offer(run, Step.Started({ session }));
  const first = yield* service.start({ cwd: '/', prompt: 'One' });
  const joins = Effect.gen(function* () {
    yield* Queue.offer(steer, Step.Started({ session, joined: true }));
    yield* service.send({ cwd: '/', prompt: 'Two', session, mode: 'steer' });
  });
  const isTaken = Effect.gen(function* () {
    yield* Queue.offer(run, Step.Steered({ native: {} }));
    yield* log.until((event) =>
      event.type === 'record' && event.data.type === 'steered'
        ? true
        : undefined,
    );
  });
  const told = Effect.map(still(log), () =>
    log.records().flatMap(({ data }) => {
      if (data.type === 'prompted') return [`> ${data.prompt}`];
      return data.type === 'raw' || data.type === 'started'
        ? []
        : [data.type === 'ended' ? data.status : data.type];
    }),
  );
  const ends = (status: 'completed' | 'cancelled') =>
    Effect.gen(function* () {
      yield* Queue.offer(run, Step.Ended({ status }));
      expect(ending(yield* log.played(first)).status).toBe(status);
      yield* log.until((event) =>
        event.type === 'session' && event.status === 'idle' ? true : undefined,
      );
      return yield* told;
    });
  return { joins, isTaken, ends, told };
});

it.effect('words the agent took are told once, however soon it took them', () =>
  Effect.gen(function* () {
    for (const isSoon of [false, true]) {
      const { joins, isTaken, ends } = yield* scripted;
      yield* isSoon
        ? Effect.andThen(isTaken, joins)
        : Effect.andThen(joins, isTaken);
      expect(yield* ends('cancelled'), `soon: ${isSoon}`).toEqual([
        '> One',
        'steered',
        'cancelled',
      ]);
    }
  }).pipe(Effect.scoped),
);

it.effect('words that reach the agent as it ends are told as cancelled', () =>
  Effect.gen(function* () {
    const { joins, ends, told } = yield* scripted;
    yield* ends('completed');
    yield* joins;
    expect(yield* told).toEqual(['> One', 'completed', '> Two', 'cancelled']);
  }).pipe(Effect.scoped),
);

it.effect(
  'words the agent never took are told as cancelled, however it ends',
  () =>
    Effect.gen(function* () {
      for (const status of ['completed', 'cancelled'] as const) {
        const { joins, ends } = yield* scripted;
        yield* joins;
        expect(yield* ends(status), status).toEqual([
          '> One',
          status,
          '> Two',
          'cancelled',
        ]);
      }
    }).pipe(Effect.scoped),
);
