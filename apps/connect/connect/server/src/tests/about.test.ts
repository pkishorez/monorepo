import { createServer } from 'node:http';
import { NodeHttpServer } from '@effect/platform-node';
import { Effect, Layer } from 'effect';
import { HttpRouter, HttpServer } from 'effect/http';
import { RpcClient } from 'effect/rpc';
import { expect, it } from 'vitest';
import {
  ConnectServerForConnectUi,
  PATH as FOR_CONNECT_UI,
  VERSION as FOR_CONNECT_UI_VERSION,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import {
  ConnectServerForAppServer,
  PATH as FOR_APP_SERVER,
  VERSION as FOR_APP_SERVER_VERSION,
} from '@kestack/connect-contracts/connect-server/for-app-server';
import { client } from '@kestack/rpc-toolkit/rpc/http';
import { about } from '../about.ts';
import { forConnectUi } from '../rpc/for-connect-ui/index.ts';
import { forAppServer } from '../rpc/for-app-server/index.ts';

const listening = NodeHttpServer.layer(createServer, {
  host: '127.0.0.1',
  port: 0,
});

it('tells the Connect UI about itself', async () => {
  const told = await HttpServer.addressFormattedWith((url) =>
    RpcClient.make(ConnectServerForConnectUi).pipe(
      Effect.flatMap((answerer) => answerer.About()),
      Effect.scoped,
      Effect.provide(
        client(ConnectServerForConnectUi, { url: `${url}${FOR_CONNECT_UI}` }),
      ),
    ),
  ).pipe(
    Effect.provide(
      HttpRouter.serve(forConnectUi).pipe(Layer.provideMerge(listening)),
    ),
    Effect.runPromise,
  );
  expect(told).toEqual({ ...about, version: FOR_CONNECT_UI_VERSION });
});

it('tells an app server about itself', async () => {
  const told = await HttpServer.addressFormattedWith((url) =>
    RpcClient.make(ConnectServerForAppServer).pipe(
      Effect.flatMap((answerer) => answerer.About()),
      Effect.scoped,
      Effect.provide(
        client(ConnectServerForAppServer, { url: `${url}${FOR_APP_SERVER}` }),
      ),
    ),
  ).pipe(
    Effect.provide(
      HttpRouter.serve(forAppServer).pipe(Layer.provideMerge(listening)),
    ),
    Effect.runPromise,
  );
  expect(told).toEqual({ ...about, version: FOR_APP_SERVER_VERSION });
});
