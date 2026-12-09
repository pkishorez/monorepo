import { View } from '@kestack/kabuki/react';
import {
  init,
  PlacedTodos,
  placeKeysOf,
  Remembered,
  TodoListShape,
  updates,
} from './logic/index.ts';
import { Body } from './view/index.ts';

export const TodoList = TodoListShape.build({
  init,
  on: updates,
  data: {
    live: PlacedTodos.follow(({ props }) => ({
      places: placeKeysOf(props.instances, true),
    })),
    away: PlacedTodos.follow(({ props }) => ({
      places: placeKeysOf(props.instances, false),
    })),
    remembered: Remembered,
  },
});

export const TodoListView = View.make(TodoList, (self) => <Body {...self} />);
