import { request } from 'node:http';
import { createServer as createNetServer } from 'node:net';
import type { AddressInfo } from 'node:net';
import { Effect, Layer } from 'effect';
import { describe, expect, it } from 'vitest';
import { makeDevtoolsServer, startRefusal } from '../index.js';

const freePort = () =>
  new Promise<number>((resolve) => {
    const server = createNetServer();
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as AddressInfo;
      server.close(() => resolve(port));
    });
  });

const status = (port: number, path: string, headers: Record<string, string>) =>
  new Promise<number>((resolve, reject) => {
    const sent = request(
      { host: '127.0.0.1', port, path, headers },
      (response) => {
        response.resume();
        response.on('end', () => resolve(response.statusCode ?? 0));
      },
    );
    sent.on('error', reject);
    sent.end();
  });

const serving = <A>(
  options: {
    readonly token?: string;
    readonly hosts?: ReadonlyArray<string>;
    readonly pageOrigins?: ReadonlyArray<string>;
  },
  use: (port: number) => Promise<A>,
) =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const port = yield* Effect.promise(freePort);
        yield* Layer.build(
          makeDevtoolsServer({
            port,
            version: '0.0.0',
            skipUiCheck: true,
            uiRoot: '/nowhere',
            ...options,
          }),
        );
        return yield* Effect.promise(() => use(port));
      }),
    ),
  );

describe('reaching DevTools from another host', () => {
  it('refuses to start with --host and no --token', () => {
    expect(startRefusal({ hosts: ['devtools.example.com'] })).toContain(
      '--token',
    );
    expect(
      startRefusal({ hosts: ['devtools.example.com'], token: 't' }),
    ).toBeNull();
    expect(startRefusal({})).toBeNull();
  });

  it('serves only the dial, at /kabuki/connect or /__devtools/kabuki/connect, with the token, on a host it is given', () =>
    serving(
      { token: 'right', hosts: ['devtools.example.com'] },
      async (port) => {
        const there = { host: 'devtools.example.com' };
        expect(await status(port, '/kabuki/connect', there)).toBe(403);
        expect(await status(port, '/kabuki/connect?token=right', there)).toBe(
          426,
        );
        expect(
          await status(port, '/__devtools/kabuki/connect?token=right', there),
        ).toBe(426);
        expect(await status(port, '/kabuki/sessions?token=right', there)).toBe(
          403,
        );
        expect(await status(port, '/health', there)).toBe(403);
        expect(
          await status(port, '/kabuki/connect?token=right', {
            host: 'elsewhere.example.com',
          }),
        ).toBe(403);
        expect(
          await status(port, '/health', { host: `127.0.0.1:${port}` }),
        ).toBe(200);
      },
    ));
});

describe('pages from another origin, with no token', () => {
  it('may dial only from this computer or an origin DevTools was started with', () =>
    serving({ pageOrigins: ['https://*.example.com'] }, async (port) => {
      const from = (origin: string) => ({ origin });
      expect(
        await status(port, '/kabuki/connect', from('http://localhost:5173')),
      ).toBe(426);
      expect(
        await status(port, '/kabuki/connect', from('https://shop.example.com')),
      ).toBe(426);
      expect(
        await status(port, '/kabuki/connect', from('https://evil.test')),
      ).toBe(403);
    }));
});
