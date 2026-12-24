import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect } from 'effect';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { download, readHash } from '../real/fetch.ts';

const WHOLE = 'the whole speech model';

const asked: Array<string | undefined> = [];

const server = createServer((request, response) => {
  const { range } = request.headers;
  asked.push(range);
  const from = Number(/^bytes=(\d+)-$/.exec(range ?? '')?.[1] ?? 0);
  if (from >= WHOLE.length) return void response.writeHead(416).end();
  const body = WHOLE.slice(from);
  response
    .writeHead(range === undefined ? 200 : 206, {
      'content-length': body.length,
    })
    .end(body);
});

const url = () =>
  `http://127.0.0.1:${(server.address() as AddressInfo).port}/model`;

const newFile = () => join(mkdtempSync(join(tmpdir(), 'fetch-')), 'model');

beforeAll(
  () =>
    new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', resolve);
    }),
);
afterAll(() => void server.close());

describe('download', () => {
  it('gets a file, telling how much of it is there', async () => {
    const file = newFile();
    const told: Array<number> = [];
    await Effect.runPromise(
      download(url(), file, (done) => Effect.sync(() => void told.push(done))),
    );
    expect(readFileSync(file, 'utf8')).toBe(WHOLE);
    expect(told.at(-1)).toBe(WHOLE.length);
  });

  it('gets only what is left of a file it began', async () => {
    const file = newFile();
    writeFileSync(file, WHOLE.slice(0, 9));
    await Effect.runPromise(download(url(), file, () => Effect.void));
    expect(asked.at(-1)).toBe('bytes=9-');
    expect(readFileSync(file, 'utf8')).toBe(WHOLE);
  });

  it('leaves a file that is whole as it is', async () => {
    const file = newFile();
    writeFileSync(file, WHOLE);
    await Effect.runPromise(download(url(), file, () => Effect.void));
    expect(readFileSync(file, 'utf8')).toBe(WHOLE);
  });
});

it('knows a file by its checksum', async () => {
  const file = newFile();
  writeFileSync(file, 'abc');
  expect(await Effect.runPromise(readHash(file, 'sha256', 'hex'))).toBe(
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
  );
});
