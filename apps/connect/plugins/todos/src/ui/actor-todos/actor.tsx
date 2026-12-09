import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { PluginUi } from '@kestack/connect-plugin/ui';
import { Replicas } from '@kestack/std-toolkit/replica';
import { TodosPlugin } from '@kestack/connect-plugin-todos/api';
import {
  TodoList,
  TodoListView,
  TodosReplica,
} from './children/actor-todo-list/index.ts';
import { TodosShape } from './logic/shared/index.ts';

export const Todos = TodosShape.build({
  data: { instances: PluginUi.readInstances(TodosPlugin) },
  provides: {
    capabilities: [TodosReplica],
    layer: () => Replicas.layer([TodosReplica]),
  },
  children: {
    list: Actor.child(TodoList, {
      props: ({ data }) => ({ instances: data.instances.value }),
    }),
  },
});

export const TodosView = View.make(Todos, (self) => (
  <TodoListView instance={self.children.list} />
));
