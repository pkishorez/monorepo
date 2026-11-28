import { Plugin } from '@kestack/connect/plugin';
import { TodosApi } from '../todos/contract/index.js';

export const TodosPlugin = Plugin.contract({
  name: 'todos',
  about:
    'A short list of to-dos kept on each Computer: list them, add one, mark one done or not, remove one.',
  api: TodosApi,
  mcp: true,
  computers: 'several',
  ui: true,
});
