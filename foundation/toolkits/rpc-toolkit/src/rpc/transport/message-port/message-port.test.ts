import { Context, Effect, Layer, Schema, Stream } from 'effect';
import { Rpc, RpcClient, RpcGroup } from 'effect/rpc';
import type { RpcClientError } from 'effect/rpc/RpcClientError';
import { describe, expect, it } from 'vitest';

import { client, relay, server } from './index.ts';

class NotFound extends Schema.Error<NotFound>('test/NotFound')({
  _tag: Schema.tag('NotFound'),
  id: Schema.String,
}) {}

const Note = Schema.Struct({
  id: Schema.String,
  at: Schema.Date,
});

const Api = RpcGroup.make(
  Rpc.make('Get', {
    payload: { id: Schema.String },
    success: Note,
    error: NotFound,
  }),
  Rpc.make('Count', {
    payload: { to: Schema.Number },
    success: Schema.Number,
    stream: true,
  }),
);

const AT = new Date('2026-12-03T10:00:00.000Z');

const Handlers = Api.toLayer({
  Get: ({ id }) =>
    id === 'a'
      ? Effect.succeed({ id, at: AT })
      : Effect.fail(new NotFound({ id })),
  Count: ({ to }) => Stream.range(1, to),
});

const channel = Effect.acquireRelease(
  Effect.sync(() => new MessageChannel()),
  ({ port1, port2 }) =>
    Effect.sync(() => {
      port1.close();
      port2.close();
    }),
);

const run = <A, E>(
  use: (
    api: RpcClient.RpcClient<RpcGroup.Rpcs<typeof Api>, RpcClientError>,
  ) => Effect.Effect<A, E>,
  through: 'direct' | 'relay',
) =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const served = yield* channel;
        yield* Layer.build(
          server(Api, served.port2).pipe(Layer.provide(Handlers)),
        );
        if (through === 'direct') {
          const context = yield* Layer.build(client(Api, served.port1));
          const api = yield* RpcClient.make(Api).pipe(
            Effect.provideContext(context),
          );
          return yield* use(api);
        }
        const toServer = yield* Layer.build(client(Api, served.port1));
        const sandbox = yield* channel;
        yield* relay(sandbox.port2, Context.get(toServer, RpcClient.Protocol));
        const context = yield* Layer.build(client(Api, sandbox.port1));
        const api = yield* RpcClient.make(Api).pipe(
          Effect.provideContext(context),
        );
        return yield* use(api);
      }),
    ),
  );

describe.each(['direct', 'relay'] as const)('message-port, %s', (through) => {
  it('answers a call, its values decoded as they were sent', async () => {
    const note = await run((api) => api.Get({ id: 'a' }), through);
    expect(note).toEqual({ id: 'a', at: AT });
    expect(note.at).toBeInstanceOf(Date);
  });

  it('matches concurrent successes and failures to their callers', async () => {
    const ids = Array.from({ length: 100 }, (_, i) =>
      i % 2 ? 'a' : String(i),
    );
    const answers = await run(
      (api) =>
        Effect.forEach(
          ids,
          (id) =>
            api.Get({ id }).pipe(
              Effect.catchTag('NotFound', (missing) => Effect.succeed(missing)),
              Effect.map((answer) => answer.id),
            ),
          { concurrency: 'unbounded' },
        ),
      through,
    );
    expect(answers).toEqual(ids);
  });

  it('fails a call with its own typed error', async () => {
    const failed = await run(
      (api) => Effect.flip(api.Get({ id: 'missing' })),
      through,
    );
    expect(failed).toEqual(new NotFound({ id: 'missing' }));
  });

  it('streams more values than one window, acking as it reads', async () => {
    const counted = await run(
      (api) => Stream.runCollect(api.Count({ to: 300 })),
      through,
    );
    expect(counted).toHaveLength(300);
    expect(counted.at(-1)).toBe(300);
  });
});

describe('message-port', () => {
  it('forwards queued calls in order without yielding between each message', () =>
    Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const incoming = yield* channel;
          const outgoing = yield* channel;
          const context = yield* Layer.build(client(Api, outgoing.port1));
          const protocol = Context.get(context, RpcClient.Protocol);
          const sent: string[] = [];
          const firstTurn = Promise.withResolvers<string[]>();
          yield* relay(incoming.port1, {
            ...protocol,
            send: (_, message) =>
              Effect.sync(() => {
                sent.push(message._tag);
                if (sent.length === 1)
                  queueMicrotask(() => firstTurn.resolve(sent.slice()));
              }),
          });
          const calls = ['Ping', 'Eof', 'Ping'];
          for (const _tag of calls)
            incoming.port1.dispatchEvent(
              new MessageEvent('message', { data: { _tag } }),
            );
          expect(yield* Effect.promise(() => firstTurn.promise)).toEqual(calls);
        }),
      ),
    ));

  it('drops messages that are not Effect RPC', async () => {
    const note = await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const served = yield* channel;
          yield* Layer.build(
            server(Api, served.port2).pipe(Layer.provide(Handlers)),
          );
          served.port1.postMessage('hello');
          served.port1.postMessage({ _tag: 'Steal', what: 'keys' });
          const context = yield* Layer.build(client(Api, served.port1));
          const api = yield* RpcClient.make(Api).pipe(
            Effect.provideContext(context),
          );
          return yield* api.Get({ id: 'a' });
        }),
      ),
    );
    expect(note.id).toBe('a');
  });
});

it('tells the server of a call its group does not have, and fails it for the caller', async () => {
  const Newer = Api.add(Rpc.make('Rename'));
  const unknown: Array<string> = [];
  const { get, rename } = await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const { port1, port2 } = yield* channel;
        yield* Layer.build(
          server(Api, port2, {
            onUnknownCall: (call) => Effect.sync(() => unknown.push(call)),
          }).pipe(Layer.provide(Handlers)),
        );
        const api = yield* RpcClient.make(Newer).pipe(
          Effect.provideContext(yield* Layer.build(client(Newer, port1))),
        );
        const get = yield* Effect.exit(api.Get({ id: 'a' }));
        return { get, rename: yield* Effect.exit(api.Rename()) };
      }),
    ),
  );
  expect(get._tag).toBe('Success');
  expect(rename._tag).toBe('Failure');
  expect(unknown).toEqual(['Rename']);
});
