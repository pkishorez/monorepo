import { createServer } from 'node:http';
import { NodeHttpServer } from '@effect/platform-node';
import { Effect, Layer } from 'effect';
import { HttpRouter, HttpServer } from 'effect/http';
import { RpcClient } from 'effect/rpc';
import { expect, it } from 'vitest';
import { TodosServerForTodosUi, PATH } from '../../contract/index.ts';
import { client } from '@kestack/rpc-toolkit/rpc/http';
import { about } from '../about.ts';
import { forAppUi } from '../rpc/for-app-ui/index.ts';

const listening = NodeHttpServer.layer(createServer, {
  host: '127.0.0.1',
  port: 0,
});

it('tells its UI about itself', async () => {
  const told = await HttpServer.addressFormattedWith((url) =>
    RpcClient.make(TodosServerForTodosUi).pipe(
      Effect.flatMap((answerer) => answerer.About()),
      Effect.scoped,
      Effect.provide(client(TodosServerForTodosUi, { url: `${url}${PATH}` })),
    ),
  ).pipe(
    Effect.provide(
      HttpRouter.serve(forAppUi).pipe(Layer.provideMerge(listening)),
    ),
    Effect.runPromise,
  );
  expect(told).toEqual(about);
});
