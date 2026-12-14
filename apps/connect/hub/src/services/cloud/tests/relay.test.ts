import { Effect, Schema, Stream } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { server } from '@kestack/rpc-toolkit/rpc/http';
import { Refused } from '../contract/index.ts';
import { relayOver, type Signing } from '../real/relay.ts';

const CONNECT = 'https://connect.test';
const AT = { plugin: 'notes', account: 'ada' };

const FILE = {
  path: 'assets/app.js',
  sha256: '0'.repeat(64),
  size: 2,
};

const BUNDLE = {
  name: 'notes',
  version: '1.0.0',
  entry: 'index.html',
  files: [FILE],
};

interface Sent {
  readonly method: string;
  readonly path: string;
  readonly credentials: RequestCredentials | undefined;
  readonly headers: Headers;
}

const serve = (answer: (path: string) => Response) => {
  const sent: Sent[] = [];
  vi.stubGlobal(
    'fetch',
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = new Request(input, init);
      const path = new URL(request.url).pathname;
      sent.push({
        method: request.method,
        path,
        credentials: init?.credentials,
        headers: request.headers,
      });
      return answer(path);
    },
  );
  return sent;
};

afterEach(() => vi.unstubAllGlobals());

const onWeb: Signing = (account) =>
  Effect.succeed({
    credentials: 'include',
    headers: { 'expect-user': account },
  });

const onPhone: Signing = () =>
  Effect.succeed({
    credentials: 'omit',
    headers: { authorization: 'Bearer token' },
  });

describe('the relay to Cloud', () => {
  it('reads the Bundle and its files under /p/<plugin>/', async () => {
    const sent = serve((path) =>
      path === '/p/notes/bundle.json'
        ? Response.json(BUNDLE)
        : new Response('ok'),
    );
    const relay = relayOver(CONNECT, onWeb);
    expect(await Effect.runPromise(relay.bundle(AT))).toEqual(BUNDLE);
    const bytes = await Effect.runPromise(relay.bundleFile(AT, FILE));
    expect(new TextDecoder().decode(bytes)).toBe('ok');
    expect(sent.map(({ method, path }) => `${method} ${path}`)).toEqual([
      'GET /p/notes/bundle.json',
      'GET /p/notes/assets/app.js',
    ]);
    expect(sent.every(({ credentials }) => credentials === 'include')).toBe(
      true,
    );
    expect(sent[0]?.headers.get('expect-user')).toBe('ada');
    expect(await Effect.runPromise(relay.bundleSource(AT))).toEqual({
      url: `${CONNECT}/p/notes/bundle.json`,
      headers: { 'expect-user': 'ada' },
    });
  });

  it('signs with the phone’s token and sends no cookie', async () => {
    const sent = serve(() => Response.json(BUNDLE));
    await Effect.runPromise(relayOver(CONNECT, onPhone).bundle(AT));
    expect(sent[0]?.credentials).toBe('omit');
    expect(sent[0]?.headers.get('authorization')).toBe('Bearer token');
  });

  it('says why Cloud refused', async () => {
    serve((path) =>
      path === '/p/notes/bundle.json'
        ? new Response('no', { status: 404 })
        : new Response('no', { status: 403 }),
    );
    const relay = relayOver(CONNECT, onWeb);
    expect(await Effect.runPromise(Effect.flip(relay.bundle(AT)))).toEqual(
      new Refused({ reason: 'Cloud has no page for this app yet.' }),
    );
    expect(
      await Effect.runPromise(
        Effect.flip(
          relay.call(AT, { computer: 'c1', action: 'Echo', input: null }),
        ),
      ),
    ).toEqual(
      new Refused({ reason: 'Cloud didn’t let this app reach that Computer.' }),
    );
  });

  it('asks nothing of Cloud when it cannot sign', async () => {
    const sent = serve(() => Response.json(BUNDLE));
    const unsigned: Signing = () =>
      Effect.fail(new Refused({ reason: 'Sign in again.' }));
    const relay = relayOver(CONNECT, unsigned);
    expect(await Effect.runPromise(Effect.flip(relay.bundle(AT)))).toEqual(
      new Refused({ reason: 'Sign in again.' }),
    );
    expect(sent).toEqual([]);
  });

  it('calls and streams an action that takes no input, as a frame leaves it out', async () => {
    const OnComputer = RpcGroup.make(
      Rpc.make('list', { success: Schema.String }),
      Rpc.make('watch', { success: Schema.Number, stream: true }),
    );
    const computer = server(
      OnComputer,
      OnComputer.toLayer({
        list: () => Effect.succeed('all of it'),
        watch: () => Stream.make(1, 2),
      }),
    );
    vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) =>
      computer(new Request(input, init)),
    );
    const relay = relayOver(CONNECT, onWeb);
    expect(
      await Effect.runPromise(
        relay.call(AT, { computer: 'c1', action: 'list' }),
      ),
    ).toBe('all of it');
    expect([
      ...(await Effect.runPromise(
        Stream.runCollect(
          relay.stream(AT, { computer: 'c1', action: 'watch' }),
        ),
      )),
    ]).toEqual([1, 2]);
  });
});
