import { Context, Effect, Layer, Queue, Stream } from 'effect';
import { RpcGroup } from 'effect/rpc';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ReopenWhen } from '../../reopen/index.ts';
import { client, RpcConnection } from './client.ts';

const dials: Array<{ url: string; protocols: unknown }> = [];
const sockets: Array<FakeWebSocket> = [];

class FakeWebSocket extends EventTarget {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;
  readonly readyState = 0;
  binaryType = 'blob';
  constructor(url: string, protocols?: unknown) {
    super();
    dials.push({ url, protocols });
    sockets.push(this);
  }
  send() {}
  close() {}
}

const original = globalThis.WebSocket;
afterEach(() => {
  globalThis.WebSocket = original;
  dials.length = 0;
  sockets.length = 0;
});

const dial = (options: Parameters<typeof client>[1]) => {
  globalThis.WebSocket = FakeWebSocket as unknown as typeof WebSocket;
  return Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        yield* Layer.build(client(RpcGroup.make(), options));
        yield* Effect.promise(() =>
          vi.waitFor(() => expect(dials.length).toBeGreaterThan(0), {
            timeout: 1_000,
          }),
        );
      }),
    ),
  );
};

describe('client', () => {
  it('offers no protocols unless given some', async () => {
    await dial({ url: 'wss://example.test/rpc' });
    expect(dials[0]).toEqual({
      url: 'wss://example.test/rpc',
      protocols: undefined,
    });
  });

  it('offers the protocols given', async () => {
    await dial({ url: 'wss://example.test/rpc', protocols: ['a', 'b.c'] });
    expect(dials[0]?.protocols).toEqual(['a', 'b.c']);
  });

  it('runs protocols given as an Effect on connect', async () => {
    await dial({
      url: 'wss://example.test/rpc',
      protocols: Effect.succeed(['fresh']),
    });
    expect(dials[0]?.protocols).toEqual(['fresh']);
  });

  it('closes while a URL given as an Effect still waits, dialling nothing', async () => {
    globalThis.WebSocket = FakeWebSocket as unknown as typeof WebSocket;
    const closed = Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          yield* Layer.build(
            client(RpcGroup.make(), {
              url: Effect.never as Effect.Effect<string>,
            }),
          );
          yield* Effect.sleep('20 millis');
        }),
      ),
    );
    await expect(closed).resolves.toBeUndefined();
    expect(dials).toEqual([]);
  });

  it('opens a new socket each time `ReopenWhen` emits', async () => {
    class ClosingWebSocket extends FakeWebSocket {
      override readonly readyState = 1 as never;
      override close() {
        closed.push(this);
        this.dispatchEvent(
          Object.assign(new Event('close'), { code: 1000, reason: '' }),
        );
      }
    }
    const closed: Array<FakeWebSocket> = [];
    globalThis.WebSocket = ClosingWebSocket as unknown as typeof WebSocket;
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const changes = yield* Queue.unbounded<string>();
          const built = yield* Layer.build(
            client(RpcGroup.make(), { url: 'wss://example.test/rpc' }).pipe(
              Layer.provide(
                Layer.succeed(ReopenWhen, Stream.fromQueue(changes)),
              ),
            ),
          );
          const { connectionStatus } = Context.get(built, RpcConnection);
          const reach = (wanted: string) =>
            connectionStatus.pipe(
              Stream.filter((status) => status === wanted),
              Stream.take(1),
              Stream.runDrain,
              Effect.timeout('2 seconds'),
            );
          yield* reach('connected');
          expect(sockets).toHaveLength(1);

          yield* Queue.offer(changes, 'ben');
          yield* reach('reconnecting');
          yield* reach('connected');
          expect(new Set(closed)).toEqual(new Set([sockets[0]]));
          expect(sockets).toHaveLength(2);
        }),
      ),
    );
  });

  it("tells `watch` of a socket's first frame, and how it closed", async () => {
    const told: Array<unknown> = [];
    await dial({
      url: 'wss://example.test/rpc',
      watch: {
        answered: () => told.push('answered'),
        closed: (close) => told.push(close),
      },
    });
    const socket = sockets[0]!;
    socket.dispatchEvent(new MessageEvent('message', { data: '[]' }));
    socket.dispatchEvent(new MessageEvent('message', { data: '[]' }));
    socket.dispatchEvent(
      Object.assign(new Event('close'), { code: 4409, reason: 'why' }),
    );
    expect(told).toEqual(['answered', { code: 4409, reason: 'why' }]);
  });
});
