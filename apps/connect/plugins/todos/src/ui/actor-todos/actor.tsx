import { View } from '@kestack/kabuki/react';
import { Changes } from '../replica/index.ts';
import { init, TodosOn, TodosShape, updates } from './logic/index.ts';
import { Body } from './view/index.ts';

export const Todos = TodosShape.build({
  init,
  on: updates,
  data: {
    todos: TodosOn.read(({ props }) => ({ computer: props.computer.id })),
    changes: Changes.read(),
  },
});

export const TodosView = View.make(Todos, (self) => <Body {...self} />);
