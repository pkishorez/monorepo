import { View } from '@kestack/kabuki/react';
import { PluginUi } from '@kestack/connect-plugin/ui';
import { TodosPlugin } from '@kestack/connect-plugin-todos/api';
import { InstancePageLive, InstancePageView } from './instance/page.tsx';
import { init, TodosShape, updates, workers } from './logic/index.ts';
import { Body, NestedBody } from './view/index.ts';

export const Todos = TodosShape.build({
  init,
  on: updates,
  workers,
  data: { instances: PluginUi.readInstances(TodosPlugin) },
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
