import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import {
  ComputerTodos,
  ComputerTodosView,
} from './children/actor-computer-todos/index.ts';
import {
  init,
  nameOf,
  reachableIds,
  TodosShape,
  updates,
  workers,
} from './logic/index.ts';
import { Body } from './view/index.ts';

export const Todos = TodosShape.build({
  init,
  on: updates,
  workers,
  children: {
    lists: Actor.child(ComputerTodos, {
      each: reachableIds,
      input: (data, id) => ({ computer: id, name: nameOf(data, id) }),
    }),
  },
});

export const TodosView = View.make(Todos, (self) => (
  <Body
    {...self}
    lists={self.children.lists.map((list) => ({
      key: list.key,
      view: <ComputerTodosView instance={list} />,
    }))}
  />
));
