import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { add, mark, remove } from './commands.ts';
import { atOf, type ComputerTodosShape } from './shared/index.ts';

export const init: InitOf<typeof ComputerTodosShape> = ({
  computer,
  instance,
  label,
}) => ({
  model: { computer, instance, label, todos: [], problem: null },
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
      : { command: add({ ...atOf(model), title: title.trim() }) },
  Marked: ({ id, done }, { model }) => ({
    model: {
      todos: model.todos.map((each) =>
        each.id === id ? { ...each, done } : each,
      ),
    },
    command: mark({ ...atOf(model), id, done }),
  }),
  Removed: ({ id }, { model }) => ({
    model: { todos: model.todos.filter((each) => each.id !== id) },
    command: remove({ ...atOf(model), id }),
  }),
};
