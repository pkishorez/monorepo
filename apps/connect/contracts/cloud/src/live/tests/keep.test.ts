import { Effect, Option, type Scope, Stream, SubscriptionRef } from 'effect';
import { TestClock } from 'effect/testing';
import { describe, expect, it } from 'vitest';
import {
  alwaysSeen,
  keep,
  type Kept,
  LIVE_EMPTY,
  type LivePlugins,
  liveLine,
  type Sight,
} from '../index.js';

const todosAt = (version: string): LivePlugins => ({
  todos: { version, title: 'Todos', status: { _tag: 'Ready' }, update: null },
});

interface Answer {
  readonly computers: ReadonlyArray<string>;
  readonly version: string;
}

const lineWorld = () => {
  const asked: Array<string> = [];
  let status = 200;
  let line: ReadableStreamDefaultController<Uint8Array> | null = null;
  let aborted = 0;
  const bytes = (text: string) => new TextEncoder().encode(text);
  return {
    asked,
    answerWith: (next: number) => (status = next),
    say: (text: string) => line!.enqueue(bytes(text)),
    cut: () => {
      const cut = line!;
      line = null;
      cut.close();
    },
    aborted: () => aborted,
    open: (computer: string) => async (signal: AbortSignal) => {
      asked.push(computer);
      if (status === 0) throw new Error('no network');
      if (status !== 200) return new Response('no', { status });
      signal.addEventListener('abort', () => (aborted += 1));
      return new Response(
        new ReadableStream<Uint8Array>({
          start: (controller) => {
            line = controller;
            controller.enqueue(bytes(liveLine(todosAt('1.0.0'))));
          },
        }),
      );
    },
  };
};

const settle = Effect.promise(
  () => new Promise<void>((resolve) => setTimeout(resolve, 20)),
);

const pass = (time: `${number} ${'seconds' | 'minutes'}`) =>
  Effect.andThen(TestClock.adjust(time), settle);

const kept = (
  lines: ReturnType<typeof lineWorld>,
  options: {
    readonly sight?: Sight;
    readonly answer?: () => Effect.Effect<Answer, string>;
  } = {},
) =>
  Effect.gen(function* () {
    let asks = 0;
    let last: Kept<Answer> | null = null;
    const keeper = yield* keep<Answer>({
      ask: Effect.suspend(() => {
        asks += 1;
        return (
          options.answer?.() ??
          Effect.succeed({ computers: ['mac'], version: '1.0.0' })
        );
      }),
      computers: ({ computers }) => computers,
      isStale: ({ version }, lives) =>
        Object.values(lives).some(
          (live) =>
            live._tag === 'Live' && live.plugins.todos?.version !== version,
        ),
      open: lines.open,
      sight: options.sight ?? alwaysSeen,
    });
    yield* Effect.forkScoped(
      Stream.runForEach(keeper.changes, (now) =>
        Effect.sync(() => {
          last = now;
        }),
      ),
    );
    yield* settle;
    return {
      keeper,
      asks: () => asks,
      live: () => last?.lives.mac?._tag,
      last: () => last!,
    };
  });

const run = <A>(program: Effect.Effect<A, never, Scope.Scope>) =>
  Effect.runPromise(
    program.pipe(Effect.scoped, Effect.provide(TestClock.layer())),
  );

describe('keeping what a page knows of its Computers', () => {
  it('asks once, follows each Computer, and does not ask again while nothing changes', () =>
    run(
      Effect.gen(function* () {
        const lines = lineWorld();
        const page = yield* kept(lines);
        expect(page.live()).toBe('Live');
        for (let beat = 0; beat < 16; beat += 1) {
          lines.say(LIVE_EMPTY);
          yield* pass('15 seconds');
        }
        expect(page.asks()).toBe(1);
        expect(lines.asked).toEqual(['mac']);
        lines.say(LIVE_EMPTY);
        yield* pass('30 seconds');
        lines.say(LIVE_EMPTY);
        yield* pass('30 seconds');
        expect(page.asks()).toBe(2);
      }),
    ));

  it('asks again when a line shows the answer is out of date, less and less often', () =>
    run(
      Effect.gen(function* () {
        const lines = lineWorld();
        const page = yield* kept(lines);
        lines.say(liveLine(todosAt('2.0.0')));
        yield* settle;
        yield* pass('2 seconds');
        expect(page.asks()).toBe(2);
        yield* pass('4 seconds');
        expect(page.asks()).toBe(2);
        yield* pass('1 seconds');
        expect(page.asks()).toBe(3);
      }),
    ));

  it('opens a cut line again before it says the Computer is down', () =>
    run(
      Effect.gen(function* () {
        const lines = lineWorld();
        const page = yield* kept(lines);
        lines.cut();
        yield* settle;
        expect(page.live()).toBe('Live');
        yield* pass('1 seconds');
        expect(page.live()).toBe('Live');
        expect(lines.asked).toHaveLength(2);

        lines.answerWith(503);
        lines.cut();
        yield* settle;
        yield* pass('1 seconds');
        expect(page.live()).toBe('Down');

        lines.answerWith(200);
        yield* pass('2 seconds');
        expect(page.live()).toBe('Live');
      }),
    ));

  it('says a Computer whose line falls silent is down', () =>
    run(
      Effect.gen(function* () {
        const lines = lineWorld();
        const page = yield* kept(lines);
        lines.answerWith(502);
        yield* pass('35 seconds');
        yield* pass('1 seconds');
        expect(page.live()).toBe('Down');
        expect(lines.aborted()).toBe(1);
      }),
    ));

  it('tells a page it cannot reach from a Computer that is down or too old', () =>
    run(
      Effect.gen(function* () {
        for (const [status, live] of [
          [0, 'Unreached'],
          [401, 'Unreached'],
          [404, 'Unreached'],
          [409, 'Untold'],
          [530, 'Down'],
        ] as const) {
          const lines = lineWorld();
          lines.answerWith(status);
          expect((yield* kept(lines)).live()).toBe(live);
        }
      }),
    ));

  it('stops following a Computer Cloud no longer lists', () =>
    run(
      Effect.gen(function* () {
        const lines = lineWorld();
        let computers = ['mac'];
        const page = yield* kept(lines, {
          answer: () => Effect.succeed({ computers, version: '1.0.0' }),
        });
        computers = [];
        yield* page.keeper.ask;
        yield* settle;
        expect(page.last().lives).toEqual({});
        expect(lines.aborted()).toBe(1);
      }),
    ));

  it('keeps the last answer when Cloud does not answer, and asks until it does', () =>
    run(
      Effect.gen(function* () {
        const lines = lineWorld();
        let answers = true;
        const page = yield* kept(lines, {
          answer: () =>
            answers
              ? Effect.succeed({ computers: ['mac'], version: '1.0.0' })
              : Effect.fail('no answer'),
        });
        answers = false;
        yield* page.keeper.ask;
        yield* settle;
        expect(page.last().failed).toBe('no answer');
        expect(Option.isSome(page.last().answer)).toBe(true);
        answers = true;
        yield* pass('5 seconds');
        expect(page.last().failed).toBeNull();
      }),
    ));

  it('asks and opens nothing while nobody looks, and at once when someone does', () =>
    run(
      Effect.gen(function* () {
        const shown = yield* SubscriptionRef.make(false);
        const turns = SubscriptionRef.changes(shown).pipe(
          Stream.filter((now) => now),
        );
        const lines = lineWorld();
        lines.answerWith(503);
        const page = yield* kept(lines, {
          sight: {
            shown: turns.pipe(Stream.take(1), Stream.runDrain),
            returns: turns.pipe(Stream.map(() => undefined)),
          },
        });
        yield* pass('30 minutes');
        expect(page.asks()).toBe(1);
        expect(lines.asked).toHaveLength(1);
        yield* SubscriptionRef.set(shown, true);
        yield* settle;
        expect(page.asks()).toBe(2);
        expect(lines.asked).toHaveLength(2);
      }),
    ));
});
