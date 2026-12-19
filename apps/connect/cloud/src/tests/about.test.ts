import { Effect } from 'effect';
import { RpcClient } from 'effect/rpc';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  CloudForConnectServer,
  PATH as FOR_CONNECT_SERVER,
  VERSION as FOR_CONNECT_SERVER_VERSION,
} from '@kestack/connect-contracts/cloud/for-connect-server';
import {
  CloudForConnectUi,
  PATH as FOR_CONNECT_UI,
  VERSION as FOR_CONNECT_UI_VERSION,
} from '@kestack/connect-contracts/cloud/for-connect-ui';
import {
  CloudForLauncher,
  PATH as FOR_LAUNCHER,
  VERSION as FOR_LAUNCHER_VERSION,
} from '@kestack/connect-contracts/cloud/for-launcher';
import contracts from '@kestack/connect-contracts/contracts.json' with { type: 'json' };
import { client } from '@kestack/rpc-toolkit/rpc/http';
import { about } from '../about.ts';
import worker from '../worker.ts';

const CLOUD = 'https://cloud.test';

beforeEach(() => {
  vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) =>
    worker.fetch(new Request(input, init)),
  );
});
afterEach(() => vi.unstubAllGlobals());

it('tells the Launcher about itself', async () => {
  const told = await RpcClient.make(CloudForLauncher).pipe(
    Effect.flatMap((cloud) => cloud.About()),
    Effect.scoped,
    Effect.provide(
      client(CloudForLauncher, { url: `${CLOUD}${FOR_LAUNCHER}` }),
    ),
    Effect.runPromise,
  );
  expect(told).toEqual({ ...about, version: FOR_LAUNCHER_VERSION });
});

it('tells the Connect server about itself', async () => {
  const told = await RpcClient.make(CloudForConnectServer).pipe(
    Effect.flatMap((cloud) => cloud.About()),
    Effect.scoped,
    Effect.provide(
      client(CloudForConnectServer, { url: `${CLOUD}${FOR_CONNECT_SERVER}` }),
    ),
    Effect.runPromise,
  );
  expect(told).toEqual({ ...about, version: FOR_CONNECT_SERVER_VERSION });
});

it('tells the Connect UI about itself', async () => {
  const told = await RpcClient.make(CloudForConnectUi).pipe(
    Effect.flatMap((cloud) => cloud.About()),
    Effect.scoped,
    Effect.provide(
      client(CloudForConnectUi, { url: `${CLOUD}${FOR_CONNECT_UI}` }),
    ),
    Effect.runPromise,
  );
  expect(told).toEqual({ ...about, version: FOR_CONNECT_UI_VERSION });
});

it('answers nothing else', async () => {
  expect((await fetch(`${CLOUD}/rpc/for-anyone`)).status).toBe(404);
});

it('publishes every contract and its versions', async () => {
  const served = await (await fetch(`${CLOUD}/contracts.json`)).json();
  expect(served).toEqual(contracts);
});
