import { Effect, Layer } from 'effect';
import { RpcSerialization, RpcServer } from 'effect/rpc';
import { TodosServerForTodosUi, PATH } from '../../../contract/index.ts';
import { about } from '../../about.ts';

export const forAppUi = RpcServer.layerHttp({
  group: TodosServerForTodosUi,
  path: PATH,
  protocol: 'http',
}).pipe(
  Layer.provide(
    TodosServerForTodosUi.toLayer({ About: () => Effect.succeed(about) }),
  ),
  Layer.provide(RpcSerialization.layerNdjson),
);
