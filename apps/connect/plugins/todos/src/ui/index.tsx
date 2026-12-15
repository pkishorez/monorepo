import { Plugin } from '@kestack/connect-plugin/ui';
import { TodosPlugin } from '../plugin.ts';
import { cards, TodosView } from './actor-todos/index.ts';
import { TodoRows } from './replica/index.ts';

export default Plugin.ui(TodosPlugin, TodosView, {
  shows: 'one',
  collections: [TodoRows],
  cards,
});
