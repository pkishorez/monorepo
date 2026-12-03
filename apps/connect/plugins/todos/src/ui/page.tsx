import { PluginUi } from '@kestack/connect-plugin/ui';
import { TodosPlugin } from '@kestack/connect-plugin-todos/api';
import {
  Todos,
  TodosNestedView,
  TodosReplica,
  TodosShape,
  TodosView,
} from './actor-todos/index.ts';

export default PluginUi.define(
  TodosPlugin,
  PluginUi.tree(TodosPlugin, {
    page: TodosShape,
    live: Todos,
    View: TodosView,
    Nested: TodosNestedView,
    replicas: [TodosReplica],
  }),
);
