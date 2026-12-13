import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { Todo } from '../../../actions.ts';
import type { TodosShape } from './shared/index.ts';

const newestFirst = (todos: ReadonlyArray<Todo>) =>
  [...todos].sort((a, b) => b.createdAt - a.createdAt);

export const init: InitOf<typeof TodosShape> = () => ({
  model: { todos: [], saved: [], version: 0, kept: 0, tries: 0 },
  state: { _tag: 'Recovering' },
});

export const broke: UpdatesOf<typeof TodosShape> = {
  Broke: ({ why }, { model }) => ({
    model: { tries: model.tries + 1 },
    state: { _tag: 'Broken', why },
  }),
};

export const recovering: UpdatesOf<typeof TodosShape, 'Recovering'> = {
  Recovered: ({ todos }, { model }) => {
    const kept = newestFirst(todos);
    return {
      model: { todos: kept, saved: kept, kept: model.version, tries: 0 },
      state: { _tag: 'Open' },
    };
  },
};

export const broken: UpdatesOf<typeof TodosShape, 'Broken'> = {
  Again: () => ({ state: { _tag: 'Recovering' } }),
};

export const open: UpdatesOf<typeof TodosShape, 'Open'> = {
  Added: ({ todo }, { model }) => ({
    model: {
      todos: newestFirst([todo, ...model.todos]),
      version: model.version + 1,
    },
  }),
  Marked: ({ id, done }, { model }) =>
    model.todos.some((todo) => todo.id === id && todo.done !== done)
      ? {
          model: {
            todos: model.todos.map((todo) =>
              todo.id === id ? { ...todo, done } : todo,
            ),
            version: model.version + 1,
          },
        }
      : {},
  Removed: ({ ids }, { model }) => {
    const todos = model.todos.filter((todo) => !ids.includes(todo.id));
    return todos.length === model.todos.length
      ? {}
      : { model: { todos, version: model.version + 1 } };
  },
  Kept: ({ version, todos }, { model }) =>
    version > model.kept ? { model: { kept: version, saved: todos } } : {},
};
