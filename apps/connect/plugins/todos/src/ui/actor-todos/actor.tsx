import { View } from '@kestack/kabuki/react';
import { Plugin } from '@kestack/connect-plugin/ui';
import { init, TodosOn, TodosShape, updates, workers } from './logic/index.ts';
import { Body } from './view/index.ts';

export const Todos = TodosShape.build({
  init,
  on: updates,
  workers,
  data: {
    computers: Plugin.Computers.follow(() => ({})),
    picked: Plugin.Picked.follow(() => ({})),
    todos: TodosOn.follow(({ model }) => ({ computer: model.picked ?? '' })),
  },
});

export const TodosView = View.make(Todos, (self) => <Body {...self} />);
