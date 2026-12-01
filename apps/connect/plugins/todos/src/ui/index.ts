import { ListChecksIcon } from 'lucide-react';
import { PluginUi } from '@kestack/connect/plugin/ui';
import { TodosPlugin } from '@kestack/connect-plugin-todos/api';
import {
  Todos,
  TodosNestedView,
  TodosReplica,
  TodosShape,
  TodosView,
} from './actor-todos/index.ts';

export default PluginUi.make(TodosPlugin, {
  title: 'Todos',
  icon: ListChecksIcon,
  page: TodosShape,
  live: Todos,
  replicas: [TodosReplica],
  View: TodosView,
  Nested: TodosNestedView,
});
