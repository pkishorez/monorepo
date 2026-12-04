import { View } from '@kestack/kabuki/react';
import {
  InstanceTodos,
  init,
  TodoListShape,
  updates,
  workers,
} from './logic/index.ts';
import { Body } from './view/index.ts';

export const TodoList = TodoListShape.build({
  init,
  on: updates,
  workers,
  data: { todos: InstanceTodos.follow(({ model }) => ({ key: model.key })) },
});

export const TodoListView = View.make(TodoList, (self) => <Body {...self} />);
