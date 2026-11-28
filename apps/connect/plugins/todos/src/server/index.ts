import { Plugin } from '@kestack/connect/plugin';
import { TodosPlugin } from './rpc/contract/index.js';
import { todosTools } from './mcp/todos/real/index.js';
import { todosHandlers } from './rpc/todos/real/index.js';
import { todosLive } from './services/todos/real/index.js';

export const TodosServer = Plugin.server(TodosPlugin, {
  services: todosLive,
  api: todosHandlers,
  mcp: todosTools,
});
