import * as Cloudflare from '@alchemy.run/cloudflare';
import { Config, Effect, Layer } from 'effect';
import { HttpServerRequest } from 'effect/http';
import { HttpApiBuilder } from 'effect/http-api';
import { Guard } from '@kestack/auth-toolkit/server';
import { serve as serveHttp } from '@kestack/auth-toolkit/server/http-api';
import { serve as serveRpc } from '@kestack/auth-toolkit/server/rpc/http';
import { serve as serveLive } from '@kestack/auth-toolkit/server/rpc/websocket/durable-object';
import { defaultBroadcaster } from '@kestack/std-toolkit/core';
import { SQLite } from '@kestack/std-toolkit/db/sqlite';
import { makeDurableObjectSQLite } from '@kestack/std-toolkit/db/sqlite/durable-object';
import { address } from '../../shared/address.ts';
import { answeredBy } from '../../shared/answered-by.ts';
import {
  Can,
  LIVE_PATH,
  RPC_PATH,
  TodosHttp,
  TodosRpcs,
} from '../contract/index.ts';
import { add, list, removeAll, todosTable, watch } from './list/index.ts';

const rpcHandlers = TodosRpcs.toLayer({
  About: () => Effect.succeed('Todos, one of the samples'),
  Watch: () => watch,
  Add: add,
  RemoveAll: () => removeAll,
});

const httpHandlers = HttpApiBuilder.group(TodosHttp, 'todos', (handlers) =>
  handlers
    .handle('list', () => list)
    .handle('add', ({ payload }) => add(payload))
    .handle('removeAll', () => removeAll),
);

export class TodosObject extends Cloudflare.DurableObject<
  TodosObject,
  Cloudflare.DurableObjectShape
>()('TodosObject') {}

export const todosObjectLayer = TodosObject.make(
  Effect.gen(function* () {
    const state = yield* Cloudflare.DurableObjectState;
    const { url, sample } = yield* address;
    const guard = Guard.make({
      name: 'Todos',
      authWorker: yield* Config.String('AUTH_URL'),
      address: url,
      callers: {
        websites: [sample('website')],
        apps: ['todos-cli'],
        thirdParties: Can,
      },
    });

    return Effect.gen(function* () {
      const table = SQLite.bind(todosTable, {
        database: makeDurableObjectSQLite({ storage: state.raw.storage }),
        mode: 'persistent',
      });
      yield* Effect.orDie(table.setup);
      const services = Layer.succeedContext(
        yield* Effect.orDie(
          Layer.build(Layer.merge(table.layer, defaultBroadcaster)),
        ),
      );
      const rpcs = Layer.provide(rpcHandlers, services);
      const live = yield* serveLive(guard, TodosRpcs, rpcs);
      const overRpc = answeredBy(serveRpc(guard, TodosRpcs, rpcs));
      const overHttp = answeredBy(
        serveHttp(guard, TodosHttp, Layer.provide(httpHandlers, services)),
      );

      return {
        ...live,
        fetch: Effect.gen(function* () {
          const { url } = yield* HttpServerRequest.HttpServerRequest;
          switch (new URL(url, 'https://todos').pathname) {
            case LIVE_PATH:
              return yield* live.fetch;
            case RPC_PATH:
              return yield* overRpc;
            default:
              return yield* overHttp;
          }
        }),
      };
    });
  }).pipe(Effect.orDie),
);
