import { Effect, Layer } from 'effect';
import { RpcClient } from 'effect/rpc';
import { TodosServerForTodosUi, PATH } from '../../../../contract/index.ts';
import { client } from '@kestack/rpc-toolkit/rpc/http';
import { TodosServer, TodosServerUnreachable } from '../contract/index.ts';

export const todosServerLayer = (url: string) =>
  Layer.effect(TodosServer)(
    Effect.map(RpcClient.make(TodosServerForTodosUi), (answerer) => ({
      about: answerer
        .About()
        .pipe(Effect.mapError(() => new TodosServerUnreachable())),
    })),
  ).pipe(
    Layer.provide(client(TodosServerForTodosUi, { url: `${url}${PATH}` })),
  );
