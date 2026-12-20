import { Layer } from 'effect';
import { RpcClient } from 'effect/rpc';
import { TodosContract } from '../../../server/rpc/todos/contract/index.ts';
import { TodosServer } from '../contract/index.ts';

export const todosServerLayer = Layer.effect(
  TodosServer,
  RpcClient.make(TodosContract),
);
