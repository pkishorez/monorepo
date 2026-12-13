import { Plugin } from '@kestack/connect-plugin/ui';
import { TodosPlugin } from '../plugin.ts';
import { cards, TodosReplica, TodosView } from './actor-todos/index.ts';

export default Plugin.ui(TodosPlugin, TodosView, {
  shows: 'one',
  replicas: [TodosReplica],
  cards,
});
