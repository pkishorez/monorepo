import { Context } from 'effect';
import type { RpcClient, RpcClientError } from 'effect/rpc';
import type { TodosContract } from '../../../server/rpc/todos/contract/index.ts';

export class TodosServer extends Context.Service<
  TodosServer,
  RpcClient.FromGroup<typeof TodosContract, RpcClientError.RpcClientError>
>()('App/service/TodosServer') {}
