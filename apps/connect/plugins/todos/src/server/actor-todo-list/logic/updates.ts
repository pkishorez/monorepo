import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { TodoListShape } from './shared/index.ts';

export const init: InitOf<typeof TodoListShape> = () => ({
  state: { _tag: 'Opening' },
});

export const openingUpdates: UpdatesOf<typeof TodoListShape, 'Opening'> = {
  Opened: ({ todos }) => ({ state: { _tag: 'Open', todos } }),
  OpenFailed: ({ why }) => ({ state: { _tag: 'Failed', why } }),
};

export const openUpdates: UpdatesOf<typeof TodoListShape, 'Open'> = {
  Added: ({ todo }, { state }) => ({
    state: { _tag: 'Open', todos: [todo, ...state.todos] },
  }),
  Marked: ({ todo }, { state }) => ({
    state: {
      _tag: 'Open',
      todos: state.todos.map((each) => (each.id === todo.id ? todo : each)),
    },
  }),
  Removed: ({ id }, { state }) => ({
    state: {
      _tag: 'Open',
      todos: state.todos.filter((each) => each.id !== id),
    },
  }),
};
