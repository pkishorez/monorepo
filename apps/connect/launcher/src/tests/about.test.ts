import { createServer } from 'node:http';
import { NodeHttpServer } from '@effect/platform-node';
import { Effect, Layer } from 'effect';
import { HttpRouter, HttpServer } from 'effect/http';
import { RpcClient } from 'effect/rpc';
import { expect, it } from 'vitest';
import {
  LauncherForConnectServer,
  PATH,
  VERSION,
} from '@kestack/connect-contracts/launcher/for-connect-server';
import { client } from '@kestack/rpc-toolkit/rpc/http';
import { about } from '../about.ts';
import { forConnectServer } from '../rpc/for-connect-server/index.ts';

const listening = NodeHttpServer.layer(createServer, {
  host: '127.0.0.1',
  port: 0,
});

it('tells the Connect server about itself', async () => {
  const told = await HttpServer.addressFormattedWith((url) =>
    RpcClient.make(LauncherForConnectServer).pipe(
      Effect.flatMap((answerer) => answerer.About()),
      Effect.scoped,
      Effect.provide(
        client(LauncherForConnectServer, { url: `${url}${PATH}` }),
      ),
    ),
  ).pipe(
    Effect.provide(
      HttpRouter.serve(
        forConnectServer({
          key: 'the-key',
          setup: Effect.fail('signed out'),
          checkWithCloud: Effect.void,
        }),
      ).pipe(Layer.provideMerge(listening)),
    ),
    Effect.runPromise,
  );
  expect(told).toEqual({ ...about, version: VERSION });
});
