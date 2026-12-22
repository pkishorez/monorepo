import { Effect, Fiber, Schema, Stream } from 'effect';
import { TestClock } from 'effect/testing';
import type { Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import type { AppRuntime } from '@kestack/kabuki/app/types';
import { Evaluated } from '../../../server/rpc/session/contract/index.ts';
import { KabukiSession } from '../contract/index.ts';
import { inPage } from '../real/index.ts';
import { evaluateIn } from '../real/page/evaluate.ts';
import { started } from './diary.ts';

const run = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const sessionOf = (app: AppRuntime) =>
  Effect.provide(Effect.service(KabukiSession), inPage(app));

const evaluated = (code: string) =>
  Effect.gen(function* () {
    const { app } = yield* started;
    const session = yield* sessionOf(app);
    const answer = yield* session.evaluate({ code });
    const sent = JSON.parse(
      JSON.stringify(Schema.encodeSync(Evaluated)(answer)),
    ) as unknown;
    expect(Schema.decodeUnknownSync(Evaluated)(sent)).toEqual(answer);
    return answer;
  });

describe('evaluate', () => {
  it('answers the value of an expression, as a console does', () =>
    run(
      Effect.gen(function* () {
        expect(yield* evaluated('1 + 2')).toEqual({ value: 3 });
        expect(yield* evaluated('await Promise.resolve("done")')).toEqual({
          value: 'done',
        });
      }),
    ));

  it('answers that it timed out when the code runs past 10 seconds', () =>
    Effect.runPromise(
      Effect.gen(function* () {
        const running = yield* Effect.forkChild(
          evaluateIn({ code: 'await new Promise(() => {})' }),
        );
        yield* TestClock.adjust('10 seconds');
        expect(yield* Fiber.join(running)).toEqual({
          error: { message: 'timed out after 10 s' },
        });
      }).pipe(Effect.provide(TestClock.layer())),
    ));

  it('runs the code as the body of an async function, and answers what it returns', () =>
    run(
      Effect.gen(function* () {
        expect(
          yield* evaluated(
            'const n = await Promise.resolve(2); return { n, list: [n, "two"] }',
          ),
        ).toEqual({ value: { n: 2, list: [2, 'two'] } });
      }),
    ));

  it('answers what the code threw, with its stack', () =>
    run(
      Effect.gen(function* () {
        const answer = yield* evaluated('throw new RangeError("too far")');
        expect(answer).toMatchObject({
          error: { message: 'RangeError: too far' },
        });
        expect('error' in answer && answer.error.stack).toMatch(/too far/);
        expect(yield* evaluated('throw "plain"')).toEqual({
          error: { message: 'plain' },
        });
        expect(yield* evaluated('return (')).toMatchObject({
          error: { message: expect.stringMatching(/^SyntaxError/) },
        });
        expect(
          yield* evaluated(
            'return { get broken() { throw new Error("no reading this") } }',
          ),
        ).toMatchObject({ error: { message: 'Error: no reading this' } });
      }),
    ));

  it('turns what JSON cannot hold into text, and cuts what is too deep or too long', () =>
    run(
      Effect.gen(function* () {
        const { value } = (yield* evaluated(`
          const looped = { name: 'loop' };
          looped.self = looped;
          const shared = { at: 1 };
          function named() {}
          return {
            looped,
            twice: [shared, shared],
            named,
            big: 10n,
            when: new Date(0),
            gone: undefined,
            nothing: NaN,
            symbol: Symbol('mark'),
            failed: new TypeError('bad'),
            set: new Set([1]),
            map: new Map([['a', 1]]),
            deep: { a: { b: { c: { d: { e: { f: 1 } } } } } },
            many: Array.from({ length: 105 }, (_, i) => i),
            long: 'x'.repeat(10_005),
          };
        `)) as { readonly value: Record<string, unknown> };
        expect(value).toMatchObject({
          looped: { name: 'loop', self: '[Circular]' },
          twice: [{ at: 1 }, { at: 1 }],
          named: '[Function named]',
          big: '10n',
          when: '1970-01-01T00:00:00.000Z',
          gone: 'undefined',
          nothing: 'NaN',
          symbol: 'Symbol(mark)',
          failed: 'TypeError: bad',
          set: [1],
          map: [['a', 1]],
          deep: { a: { b: { c: { d: { e: '[…]' } } } } },
        });
        expect(value.many).toHaveLength(101);
        expect((value.many as ReadonlyArray<unknown>).at(-1)).toBe('… 5 more');
        expect(value.long).toBe(`${'x'.repeat(10_000)}… 5 more characters`);
      }),
    ));
});

describe('takeOver and rename', () => {
  it('pass the wish on to the Tab that dials DevTools', () =>
    run(
      Effect.gen(function* () {
        const { app } = yield* started;
        const wished: Array<unknown> = [];
        const wish = (asked: unknown) =>
          Effect.sync(() => void wished.push(asked));
        const session = yield* Effect.provide(
          Effect.service(KabukiSession),
          inPage(app, undefined, {
            link: () => Stream.empty,
            takeOver: () => wish('takeOver'),
            rename: wish,
            retry: () => wish('retry'),
            dialAt: wish,
          }),
        );
        yield* session.takeOver();
        yield* session.rename({ name: 'shop' });
        yield* session.retry();
        yield* session.dialAt({ url: 'http://localhost:14401' });
        expect(wished).toEqual([
          'takeOver',
          { name: 'shop' },
          'retry',
          { url: 'http://localhost:14401' },
        ]);
      }),
    ));
});
