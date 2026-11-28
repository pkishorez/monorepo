import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { add, mark, remove } from './commands.ts';
import type { ComputerTodosShape } from './shared/index.ts';

export const init: InitOf<typeof ComputerTodosShape> = ({
  computer,
  name,
}) => ({
  model: { computer, name, todos: [], problem: null },
  state: { _tag: 'Loading' },
});

export const updates: UpdatesOf<typeof ComputerTodosShape> = {
  Watched: ({ todos }) => ({
    model: { todos },
    state: { _tag: 'Ready' },
  }),
  WatchFailed: ({ reason }) => ({ state: { _tag: 'Failed', reason } }),
  Retried: () => ({ state: { _tag: 'Loading' } }),
  Called: () => ({ model: { problem: null } }),
  CallFailed: ({ reason }) => ({ model: { problem: reason } }),
  Added: ({ title }, { model }) =>
    title.trim() === ''
      ? {}
      : { command: add({ computer: model.computer, title: title.trim() }) },
  Marked: ({ id, done }, { model }) => ({
    model: {
      todos: model.todos.map((each) =>
        each.id === id ? { ...each, done } : each,
      ),
    },
    command: mark({ computer: model.computer, id, done }),
  }),
  Removed: ({ id }, { model }) => ({
    model: { todos: model.todos.filter((each) => each.id !== id) },
    command: remove({ computer: model.computer, id }),
  }),
};
