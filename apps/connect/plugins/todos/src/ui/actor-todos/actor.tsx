import { View } from '@kestack/kabuki/react';
import { PluginUi } from '@kestack/connect-plugin/ui';
import { Replicas } from '@kestack/std-toolkit/replica';
import { TodosPlugin } from '@kestack/connect-plugin-todos/api';
import { InstancePageLive, InstancePageView } from './instance/page.tsx';
import {
  init,
  TodosReplica,
  TodosShape,
  updates,
  workers,
} from './logic/index.ts';
import { Body, NestedBody } from './view/index.ts';

export const Todos = TodosShape.build({
  init,
  on: updates,
  workers,
  data: { instances: PluginUi.readInstances(TodosPlugin) },
  provides: {
    capabilities: [TodosReplica],
    layer: () => Replicas.layer([TodosReplica]),
  },
  pages: { Instance: InstancePageLive },
});

export const TodosView = View.make(Todos, (self) => (
  <Body
    {...self}
    instance={
      self.children.Instance ? (
        <InstancePageView instance={self.children.Instance} />
      ) : null
    }
  />
));

export const TodosNestedView = View.make(Todos, (self) => (
  <NestedBody {...self} />
));
