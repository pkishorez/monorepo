import { defineAppServer } from '@kestack/connect-sdk/server';
import { todosTable } from './db/index.ts';
import { TodosContract } from './rpc/todos/contract/index.ts';
import { todosHandlersLayer } from './rpc/todos/real/index.ts';

export const todosServer = defineAppServer({
  contract: TodosContract,
  table: todosTable,
  handlers: todosHandlersLayer,
});
