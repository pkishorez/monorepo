import { once } from 'node:events';
import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect } from 'effect';
import { afterEach, expect, it, vi } from 'vitest';
import { Addresses } from '../contract/index.js';
import { addressesLayer } from '../real/index.js';

afterEach(() => vi.unstubAllEnvs());

const withPortless = (script: string) => {
  const folder = mkdtempSync(join(tmpdir(), 'portless-'));
  writeFileSync(join(folder, 'portless'), `#!/bin/sh\n${script}`);
  chmodSync(join(folder, 'portless'), 0o755);
  vi.stubEnv('PATH', `${folder}:/bin:/usr/bin`);
  return folder;
};

const listening = async () => {
  const server = createServer().listen(0, '127.0.0.1');
  await once(server, 'listening');
  return { server, port: (server.address() as AddressInfo).port };
};

const open = (port: number) =>
  Effect.runPromise(
    Effect.flatMap(Addresses, (addresses) =>
      addresses.open({ host: 'api.main.shop.kishore.computer', port }),
    ).pipe(Effect.scoped, Effect.result, Effect.provide(addressesLayer)),
  );

it('gives the address to the port, and takes it back when its Scope closes', async () => {
  const folder = withPortless('echo "$@" >> "$(dirname "$0")/asked"');
  const { server, port } = await listening();
  server.close();
  expect((await open(port))._tag).toBe('Success');
  expect(readFileSync(join(folder, 'asked'), 'utf8')).toBe(
    `alias api.main.shop.kishore ${port}\nalias --remove api.main.shop.kishore\n`,
  );
});

it('says when the port is taken, and what portless says when it refuses', async () => {
  withPortless('echo "Already registered" >&2; exit 1');
  const { server, port } = await listening();
  expect(await open(port)).toMatchObject({
    failure: { message: expect.stringContaining(`Port ${port}`) },
  });
  server.close();
  await once(server, 'close');
  expect(await open(port)).toMatchObject({
    failure: { message: 'Already registered' },
  });
});

it('waits until something listens on a port', async () => {
  const { server, port } = await listening();
  server.close();
  await once(server, 'close');
  const waiting = Effect.runPromise(
    Effect.flatMap(Addresses, ({ waitUntilOpen }) => waitUntilOpen(port)).pipe(
      Effect.timeoutOption('2 seconds'),
      Effect.provide(addressesLayer),
    ),
  );
  setTimeout(() => server.listen(port, '127.0.0.1'), 300);
  expect((await waiting)._tag).toBe('Some');
  server.close();
});
