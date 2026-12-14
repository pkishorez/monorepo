import { Effect, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import type { FetchAsked } from '@kestack/connect-protocol/frame';
import { relayOver } from '../relay.ts';

const DOOR = 'https://todos-plugin.kishore.test';

const asked = (more: Partial<FetchAsked> = {}): FetchAsked => ({
  method: 'GET',
  path: '/c/m1/rpc?x=1',
  headers: {},
  ...more,
});

const collect = <A, E>(stream: Stream.Stream<A, E>) =>
  Effect.runPromise(
    Effect.result(
      Stream.runCollect(stream).pipe(Effect.map((all) => [...all])),
    ),
  );

describe('the relay of a Local page’s call', () => {
  it('sends it to the page’s own door with the bearer, never the page’s cookie or origin, and streams back the head then the bytes', async () => {
    const sent: Array<Request> = [];
    const relay = relayOver(async (input, init) => {
      sent.push(new Request(input, init));
      return new Response('answer', {
        status: 201,
        headers: { 'x-from': 'door' },
      });
    });
    const parts = await collect(
      relay(
        DOOR,
        'device-token',
        asked({
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            cookie: 'session=stolen',
            origin: 'kestack-page://todos',
            authorization: 'Bearer forged',
          },
          body: new TextEncoder().encode('{"call":1}'),
        }),
      ),
    );
    expect(sent[0]!.url).toBe(`${DOOR}/c/m1/rpc?x=1`);
    expect(sent[0]!.method).toBe('POST');
    expect(sent[0]!.headers.get('authorization')).toBe('Bearer device-token');
    expect(sent[0]!.headers.get('cookie')).toBeNull();
    expect(sent[0]!.headers.get('content-type')).toBe('application/json');
    expect(await sent[0]!.text()).toBe('{"call":1}');
    expect(parts._tag).toBe('Success');
    if (parts._tag !== 'Success') return;
    expect(parts.success[0]).toMatchObject({
      _tag: 'Head',
      status: 201,
      headers: { 'x-from': 'door' },
    });
    const bytes = parts.success.flatMap((part) =>
      part._tag === 'Bytes' ? [...part.bytes] : [],
    );
    expect(new TextDecoder().decode(new Uint8Array(bytes))).toBe('answer');
  });

  it('refuses a path outside the page’s own door without calling anything', async () => {
    let called = false;
    const relay = relayOver(async () => {
      called = true;
      return new Response('');
    });
    for (const path of ['/rpc/app', '/c/../rpc/app', 'https://evil.test/c/x'])
      expect((await collect(relay(DOOR, 't', asked({ path }))))._tag).toBe(
        'Failure',
      );
    expect(called).toBe(false);
  });

  it('fails HostRefused when the door does not answer', async () => {
    const relay = relayOver(() => Promise.reject(new TypeError('offline')));
    const parts = await collect(relay(DOOR, 't', asked()));
    expect(parts._tag).toBe('Failure');
    if (parts._tag === 'Failure')
      expect(parts.failure._tag).toBe('HostRefused');
  });

  it('cancels the door’s answer when the page stops reading', async () => {
    let cancelled = false;
    const relay = relayOver(
      async () =>
        new Response(
          new ReadableStream({
            pull: (controller) => {
              controller.enqueue(new Uint8Array([1]));
            },
            cancel: () => {
              cancelled = true;
            },
          }),
        ),
    );
    await collect(relay(DOOR, 't', asked()).pipe(Stream.take(2)));
    expect(cancelled).toBe(true);
  });
});
