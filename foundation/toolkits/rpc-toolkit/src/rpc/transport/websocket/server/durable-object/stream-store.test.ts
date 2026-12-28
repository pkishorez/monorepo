import * as Cloudflare from '@alchemy.run/cloudflare';
import { Effect, Option } from 'effect';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  fakeDurableObject,
  workerdGlobals,
  type FakeDurableObject,
} from './fake/index.ts';
import { makeStreamStore, type StreamRequest } from './stream-store.ts';

beforeEach(() => {
  for (const [name, value] of Object.entries(workerdGlobals))
    vi.stubGlobal(name, value);
});
afterEach(() => vi.unstubAllGlobals());

const run = Effect.runPromise;
const storeOf = ({ state }: FakeDurableObject) =>
  run(makeStreamStore(state.raw.storage));
const rows = (object: FakeDurableObject) => object.rows('rpc_stream_store');

const accept = async (object: FakeDurableObject) => {
  await run(
    Cloudflare.upgrade().pipe(
      Effect.provideService(Cloudflare.DurableObjectState, object.state),
    ) as Effect.Effect<unknown>,
  );
  return object.sockets.at(-1)!.socket;
};

const request = (id: string): StreamRequest => ({
  _tag: 'Request',
  id,
  tag: 'watch',
  payload: { from: 1 },
  headers: [['authorization', 'Bearer token']],
});

describe('the Stream Store', () => {
  it('keeps a socket record, its streams and their checkpoints', async () => {
    const object = fakeDurableObject();
    const store = await storeOf(object);
    const socket = await accept(object);
    await run(store.connect(socket, 7, { userId: 'u1' }));
    await run(store.start(7, request('a')));
    await run(store.start(7, request('b')));
    await run(store.putCheckpoint(7, 'a', { cursor: 3 }));
    await run(store.start(7, request('a')));

    expect(Option.getOrThrow(await run(store.getCheckpoint(7, 'a')))).toEqual({
      cursor: 3,
    });
    expect(Option.isNone(await run(store.getCheckpoint(7, 'b')))).toBe(true);
    expect(socket.deserializeAttachment()).toEqual({ clientId: 7 });

    const woken = object.sleep();
    const saved = Option.getOrThrow(
      await run((await storeOf(woken)).load(woken.sockets[0]!.socket)),
    );
    expect(saved.clientId).toBe(7);
    expect(saved.connection).toEqual({ userId: 'u1' });
    expect(
      saved.streams.map(({ request, checkpoint }) => [
        request,
        Option.getOrUndefined(checkpoint),
      ]),
    ).toEqual(
      expect.arrayContaining([
        [request('a'), { cursor: 3 }],
        [request('b'), undefined],
      ]),
    );
  });

  it('forgets an ended stream and never brings it back on a late checkpoint', async () => {
    const object = fakeDurableObject();
    const store = await storeOf(object);
    const socket = await accept(object);
    await run(store.connect(socket, 1, undefined));
    await run(store.start(1, request('a')));
    await run(store.end(1, 'a'));
    await run(store.putCheckpoint(1, 'a', 5));
    await run(store.end(1, 'never-started'));

    const saved = Option.getOrThrow(await run(store.load(socket)));
    expect(saved.streams).toEqual([]);
    expect(saved.connection).toBeUndefined();
  });

  it('reports a missing record as None', async () => {
    const object = fakeDurableObject();
    const store = await storeOf(object);
    const socket = await accept(object);
    expect(Option.isNone(await run(store.load(socket)))).toBe(true);
    socket.serializeAttachment({ garbage: true });
    expect(Option.isNone(await run(store.load(socket)))).toBe(true);
  });

  it('hard-deletes a closed socket and every stream on it', async () => {
    const object = fakeDurableObject();
    const store = await storeOf(object);
    const socket = await accept(object);
    await run(store.connect(socket, 1, undefined));
    await run(store.start(1, request('a')));
    await run(store.start(1, request('b')));
    await run(store.end(1, 'a'));
    expect(rows(object)).toBe(2);
    await run(store.forget(1));
    expect(rows(object)).toBe(0);
    expect(Option.isNone(await run(store.load(socket)))).toBe(true);
  });

  it('reconciles on boot: hard-deletes rows of sockets that are not live', async () => {
    const object = fakeDurableObject();
    const store = await storeOf(object);
    const [live, gone] = [await accept(object), await accept(object)];
    await run(store.connect(live, 1, undefined));
    await run(store.start(1, request('a')));
    await run(store.connect(gone, 2, undefined));
    await run(store.start(2, request('a')));
    await run(store.start(2, request('b')));
    expect(rows(object)).toBe(5);

    await run(store.reconcile(new Set([1])));
    expect(rows(object)).toBe(2);
    expect(Option.isSome(await run(store.load(live)))).toBe(true);
    expect(Option.isNone(await run(store.load(gone)))).toBe(true);
  });
});
