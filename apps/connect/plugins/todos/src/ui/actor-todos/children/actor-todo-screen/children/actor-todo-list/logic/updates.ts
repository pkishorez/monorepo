import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { mark, remove } from './commands.ts';
import { todoOf, type TodoListShape } from './shared/index.ts';

export const init: InitOf<typeof TodoListShape> = ({ key }) => ({
  model: { key, assets: [], returned: 0, problem: null },
});

export const updates: UpdatesOf<typeof TodoListShape> = {
  Marked: ({ id, done }, data) => {
    const todo = todoOf(data, id);
    return todo === null || !data.props.writable
      ? {}
      : {
          model: { problem: null },
          command: mark({ key: data.model.key, todo: { ...todo, done } }),
        };
  },
  Removed: ({ id }, data) => {
    const todo = todoOf(data, id);
    return todo === null || !data.props.writable
      ? { model: { returned: data.model.returned + 1 } }
      : {
          model: { problem: null },
          command: remove({ key: data.model.key, todo }),
        };
  },
  AssetsHeard: ({ refs }) => ({ model: { assets: refs } }),
  Ended: ({ failed }, { model }) =>
    failed === null
      ? {}
      : { model: { problem: failed, returned: model.returned + 1 } },
};
