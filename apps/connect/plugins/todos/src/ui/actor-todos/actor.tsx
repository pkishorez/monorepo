import { View } from '@kestack/kabuki/react';
import { init, TodosOn, TodosShape, updates } from './logic/index.ts';
import { Body } from './view/index.ts';

export const Todos = TodosShape.build({
  init,
  on: updates,
  data: {
    todos: TodosOn.follow(({ props }) => ({ computer: props.computer.id })),
  },
});

export const TodosView = View.make(Todos, (self) => <Body {...self} />);
