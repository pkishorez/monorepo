import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { add, mark, remember, remove } from './commands.ts';
import { canAddOf, pickedOf, rowOf, type TodosShape } from './shared/index.ts';

export const init: InitOf<typeof TodosShape> = () => ({
  model: { draft: '', picked: null, problem: null },
});

export const updates: UpdatesOf<typeof TodosShape> = {
  Drafted: ({ title }) => ({ model: { draft: title } }),
  Picked: ({ place }) => ({
    model: { picked: place, problem: null },
    command: remember({ place }),
  }),
  Settled: ({ place }) => ({ model: { picked: place } }),
  AddAsked: (_, data) => {
    const target = pickedOf(data);
    return target === null || !canAddOf(data)
      ? {}
      : {
          model: { draft: '', problem: null },
          command: add({ place: target.key, title: data.model.draft.trim() }),
        };
  },
  Marked: ({ id, done }, data) => {
    const picked = pickedOf(data);
    const row = rowOf(data, id);
    return picked === null || row === null || !row.writable
      ? {}
      : {
          model: { problem: null },
          command: mark({ place: picked.key, id, done }),
        };
  },
  Removed: ({ id }, data) => {
    const picked = pickedOf(data);
    const row = rowOf(data, id);
    return picked === null || row === null || !row.writable
      ? {}
      : {
          model: { problem: null },
          command: remove({ place: picked.key, id }),
        };
  },
  Ended: ({ failed }) =>
    failed === null ? {} : { model: { problem: failed } },
};
