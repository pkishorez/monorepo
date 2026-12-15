import { Context, Effect, Layer, Logger, Stream } from 'effect';
import type { Scope } from 'effect';
import { FetchHttpClient, HttpRouter } from 'effect/http';
import { NodeHttpServer } from '@effect/platform-node';
import { describe, expect, it } from 'vitest';
import { telemetryRpcRoute } from '../../../server/rpc/telemetry/real/index.js';
import { TelemetryStore } from '../../../server/services/telemetry-store/contract/index.js';
import { sqliteTelemetryStoreLayer } from '../../../server/services/telemetry-store/real/index.js';
import { tracesLayer } from '../../../server/services/traces/real/index.js';
import { Telemetry } from '../contract/index.js';
import type { Live } from '../contract/index.js';
import { telemetryLayer } from '../real/index.js';

interface Asked {
  readonly tag: string;
  readonly _u: Readonly<Record<string, string | null>>;
}

type Answer = () => Promise<Response>;

const askedOf = (body: string): Asked => {
  const { tag, payload } = JSON.parse(body.split('\n')[0]!) as {
    tag: string;
    payload: { _u?: Asked['_u'] };
  };
  return { tag, _u: payload._u ?? {} };
};

const span = (at: number) => ({
  traceId: 'trace-1',
  spanId: `span-${at}`,
  span: { name: `span ${at}`, startTimeUnixNano: String(at * 1_000_000) },
  context: {},
});

const ids = (count: number, from = 1) =>
  Array.from({ length: count }, (_, at) => `span-${from + at}`).sort();

const idsOf = (live: Live | undefined) =>
  (live?.spans ?? []).map(({ spanId }) => spanId).sort();

const setup = (
  between: (asked: Asked, answer: Answer) => Promise<Response> = (_, answer) =>
    answer(),
) =>
  Effect.gen(function* () {
    const context = yield* Layer.build(
      sqliteTelemetryStoreLayer({ path: ':memory:' }),
    );
    const store = Context.get(context, TelemetryStore);
    const web = yield* Effect.acquireRelease(
      Effect.sync(() =>
        HttpRouter.toWebHandler(
          telemetryRpcRoute.pipe(
            Layer.provide(tracesLayer),
            Layer.provide(Layer.succeed(TelemetryStore, store)),
            Layer.provide(NodeHttpServer.layerHttpServices),
          ),
          { disableLogger: true },
        ),
      ),
      (web) => Effect.promise(() => web.dispose()),
    );
    const asked: Array<Asked> = [];
    const fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = new Request(input, init);
      const each = askedOf(await request.clone().text());
      asked.push(each);
      return between(each, () => web.handler(request));
    };
    const logged: Array<string> = [];
    const telemetry = Context.get(
      yield* Layer.build(
        telemetryLayer('http://devtools.test').pipe(
          Layer.provide(
            Layer.merge(
              Layer.succeed(
                FetchHttpClient.Fetch,
                fetch as typeof globalThis.fetch,
              ),
              Logger.layer([
                Logger.make(({ message }) => void logged.push(String(message))),
              ]),
            ),
          ),
        ),
      ),
      Telemetry,
    );
    const reader = Effect.gen(function* () {
      const seen: Array<Live> = [];
      yield* Effect.forkScoped(
        Stream.runForEach(telemetry.live, (live) =>
          Effect.sync(() => void seen.push(live)),
        ),
      );
      return { seen, last: () => seen.at(-1) };
    });
    return { store, telemetry, reader, asked, logged };
  });

const slowOlder = (millis: number) => async (asked: Asked, answer: Answer) => {
  if (typeof asked._u['<'] === 'string')
    await new Promise((resolve) => setTimeout(resolve, millis));
  return answer();
};

const eventually = (check: () => void, tries = 400) =>
  Effect.gen(function* () {
    for (let at = 0; ; at++) {
      try {
        return check();
      } catch (error) {
        if (at >= tries) throw error;
      }
      yield* Effect.sleep('10 millis');
    }
  });

const run = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

describe('Telemetry', () => {
  it('shows the newest spans first, then every older one', () =>
    run(
      Effect.gen(function* () {
        const { store, reader } = yield* setup(slowOlder(20));
        yield* store.saveSpans(
          Array.from({ length: 65 }, (_, at) => span(at + 1)),
        );
        const { seen, last } = yield* reader;
        yield* eventually(() => expect(idsOf(last())).toEqual(ids(65)));
        const first = seen.find(({ spans }) => spans.length > 0);
        expect(idsOf(first)).toEqual(ids(20, 46));
        expect(last()?.ready).toBe(true);
      }),
    ));

  it(
    'shows a new span while it still reads older ones',
    () =>
      run(
        Effect.gen(function* () {
          const { store, reader } = yield* setup(slowOlder(400));
          yield* store.saveSpans(
            Array.from({ length: 200 }, (_, at) => span(at + 1)),
          );
          const { last } = yield* reader;
          yield* eventually(() =>
            expect(last()?.spans.length).toBeGreaterThan(0),
          );
          yield* store.saveSpans([span(201)]);
          yield* eventually(() => expect(idsOf(last())).toContain('span-201'));
          expect(last()!.spans.length).toBeLessThan(201);
          yield* eventually(
            () => expect(idsOf(last())).toEqual(ids(201)),
            1000,
          );
        }),
      ),
    15_000,
  );

  it('joins a log to its span, and leaves every other span the same value', () =>
    run(
      Effect.gen(function* () {
        const { store, reader } = yield* setup();
        yield* store.saveSpans([span(1), span(2)]);
        const { last } = yield* reader;
        yield* eventually(() => expect(idsOf(last())).toEqual(ids(2)));
        const find = (id: string) =>
          last()!.spans.find(({ spanId }) => spanId === id)!;
        const untouched = find('span-2');
        yield* store.insertLogs([
          {
            traceId: 'trace-1',
            spanId: 'span-1',
            log: { timeUnixNano: '1', body: { stringValue: 'hello' } },
            context: {},
          },
        ]);
        yield* eventually(() => expect(find('span-1').events).toHaveLength(1));
        expect(find('span-1').events[0]!.name).toBe('hello');
        expect(find('span-2')).toBe(untouched);
        yield* store.saveSpans([
          { ...span(2), span: { ...span(2).span, name: 'renamed' } },
        ]);
        yield* eventually(() => expect(find('span-2').name).toBe('renamed'));
      }),
    ));

  it('clears every open reader, which then shows what comes after', () =>
    run(
      Effect.gen(function* () {
        const { store, telemetry, reader } = yield* setup();
        yield* store.saveSpans([span(1), span(2)]);
        const readers = [yield* reader, yield* reader];
        for (const { last } of readers)
          yield* eventually(() => expect(idsOf(last())).toEqual(ids(2)));
        expect(yield* telemetry.clear).toBe(2);
        for (const { last } of readers)
          yield* eventually(() => expect(idsOf(last())).toEqual([]));
        yield* store.saveSpans([span(3)]);
        for (const { last } of readers)
          yield* eventually(() => expect(idsOf(last())).toEqual(['span-3']));
      }),
    ));

  it('keeps its spans while the server is down, reports it, and goes on after', () =>
    run(
      Effect.gen(function* () {
        let down = false;
        const { store, reader, logged } = yield* setup((_, answer) =>
          down ? Promise.reject(new Error('refused')) : answer(),
        );
        yield* store.saveSpans([span(1)]);
        const { last } = yield* reader;
        yield* eventually(() => expect(idsOf(last())).toEqual(ids(1)));
        down = true;
        yield* eventually(() =>
          expect(
            logged.some((line) => line.includes('Lotel could not read Spans')),
          ).toBe(true),
        );
        yield* store.saveSpans([span(2)]);
        expect(idsOf(last())).toEqual(ids(1));
        down = false;
        yield* eventually(() => expect(idsOf(last())).toEqual(ids(2)));
      }),
    ));

  it(
    'keeps its spans and asks ever less often once the server is newer',
    () =>
      run(
        Effect.gen(function* () {
          let newer = false;
          const { store, reader, asked, logged } = yield* setup(
            async ({ tag }, answer) => {
              const response = await answer();
              if (!newer || tag !== 'ListSpans') return response;
              const text = await response.text();
              return new Response(
                text.replaceAll('"_v":"v3"', '"_v":"v9"'),
                response,
              );
            },
          );
          yield* store.saveSpans([span(1)]);
          const { last } = yield* reader;
          yield* eventually(() => expect(idsOf(last())).toEqual(ids(1)));
          newer = true;
          yield* store.saveSpans([span(2)]);
          const spansAsked = () =>
            asked.filter(({ tag }) => tag === 'ListSpans').length;
          const errors = () =>
            logged.filter((line) => line.includes('Lotel could not read Spans'))
              .length;
          yield* eventually(() => expect(errors()).toBeGreaterThan(0));
          const before = spansAsked();
          yield* Effect.sleep('4 seconds');
          expect(spansAsked() - before).toBeGreaterThan(0);
          expect(spansAsked() - before).toBeLessThan(4);
          expect(idsOf(last())).toEqual(ids(1));
        }),
      ),
    20_000,
  );
});
