import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { gzipSync } from 'node:zlib';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pinnedFetch } from '../real/index.ts';

let server: Server;
let port = 0;
const hosts: Array<string | undefined> = [];

beforeAll(async () => {
  server = createServer((request, response) => {
    hosts.push(request.headers.host);
    if (request.url === '/moved') {
      response.writeHead(302, { location: 'http://10.0.0.1/' });
      response.end();
      return;
    }
    response.writeHead(200, {
      'content-type': 'text/html',
      'content-encoding': 'gzip',
    });
    response.end(gzipSync('<title>Here</title>'));
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  port = (server.address() as AddressInfo).port;
});

afterAll(() => new Promise((done) => server.close(done)));

const LOOPBACK = { address: '127.0.0.1', family: 4 } as const;

describe('a fetch pinned to the address that was checked', () => {
  it('connects to that address, never resolving the name again, and asks for the name it was given', async () => {
    const answer = await pinnedFetch(
      `http://no-such-name.invalid:${port}/page`,
      { headers: { accept: 'text/html' } },
      LOOPBACK,
    );
    expect(answer.status).toBe(200);
    expect(await answer.text()).toBe('<title>Here</title>');
    expect(hosts.at(-1)).toBe(`no-such-name.invalid:${port}`);
  });

  it('hands a redirect back instead of following it', async () => {
    const answer = await pinnedFetch(
      `http://no-such-name.invalid:${port}/moved`,
      {},
      LOOPBACK,
    );
    expect(answer.status).toBe(302);
    expect(answer.headers.get('location')).toBe('http://10.0.0.1/');
  });

  it('stops when asked to', async () => {
    const stop = new AbortController();
    stop.abort();
    await expect(
      pinnedFetch(
        `http://no-such-name.invalid:${port}/page`,
        { signal: stop.signal },
        LOOPBACK,
      ),
    ).rejects.toThrow();
  });
});
