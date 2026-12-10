import { Plugin } from '@kestack/connect-plugin';
import {
  addTodo,
  clearDone,
  listTodos,
  removeTodo,
  setDone,
  watch,
} from './actions.ts';
import { todosTable } from './tables.ts';

export const TodosPlugin = Plugin.define({
  name: 'todos',
  title: 'Todos',
  about:
    'A short list of to-dos kept on each Computer: list them, add one, mark one done or not, remove one.',
  minCli: '0.0.6',
  tables: [todosTable],
  actions: [listTodos, addTodo, setDone, removeTodo, clearDone, watch],
});
