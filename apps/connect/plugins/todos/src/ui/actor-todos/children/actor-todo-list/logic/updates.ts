import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { add, mark, remove } from './commands.ts';
import {
  canAddOf,
  rowOf,
  targetOf,
  type TodoListShape,
} from './shared/index.ts';

export const init: InitOf<typeof TodoListShape> = () => ({
  model: {
    draft: '',
    target: null,
    adding: false,
    problem: null,
    returned: 0,
  },
});

const pendingId = () => `pending-${crypto.randomUUID()}`;

const argsOf = (row: NonNullable<ReturnType<typeof rowOf>>) => ({
  place: row.place,
  todo: {
    id: row.todo,
    title: row.title,
    done: row.done,
    createdAt: row.createdAt,
  },
});

export const updates: UpdatesOf<typeof TodoListShape> = {
  Drafted: ({ title }) => ({ model: { draft: title } }),
  Targeted: ({ place }) => ({ model: { target: place } }),
  AddAsked: (_, data) => {
    const target = targetOf(data);
    return target === null || !canAddOf(data)
      ? {}
      : {
          model: { draft: '', adding: true, problem: null },
          command: add({
            place: target.key,
            title: data.model.draft.trim(),
            pending: pendingId(),
          }),
        };
  },
  Added: ({ failed }) =>
    failed === null
      ? { model: { adding: false } }
      : { model: { adding: false, problem: failed } },
  Marked: ({ id, done }, data) => {
    const row = rowOf(data, id);
    return row === null || !row.writable
      ? { model: { returned: data.model.returned + 1 } }
      : {
          model: { problem: null },
          command: mark({
            ...argsOf(row),
            todo: { ...argsOf(row).todo, done },
          }),
        };
  },
  Removed: ({ id }, data) => {
    const row = rowOf(data, id);
    return row === null || !row.writable
      ? { model: { returned: data.model.returned + 1 } }
      : { model: { problem: null }, command: remove(argsOf(row)) };
  },
  Ended: ({ failed }, { model }) =>
    failed === null
      ? {}
      : { model: { problem: failed, returned: model.returned + 1 } },
};
