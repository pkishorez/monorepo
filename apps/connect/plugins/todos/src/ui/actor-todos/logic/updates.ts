import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';
import { save } from './commands.ts';
import {
  canAddOf,
  type Change,
  rowOf,
  type TodosShape,
  isLatestOf,
  startedOf,
  without,
} from './shared/index.ts';

type Data = InstanceOf<typeof TodosShape>;

export const init: InitOf<typeof TodosShape> = () => ({
  model: { draft: '', latest: [], unsaved: [] },
});

const saving = ({ model, props }: Data, change: Change) => ({
  model: startedOf(model, props.computer.id, change),
  command: save({ computer: props.computer.id, change }),
});

const changing = (data: Data, change: Exclude<Change, { _tag: 'Add' }>) =>
  rowOf(data, change.id)?.writable === true ? saving(data, change) : {};

export const updates: UpdatesOf<typeof TodosShape> = {
  Drafted: ({ title }) => ({ model: { draft: title } }),
  AddAsked: (_, data) => {
    if (!canAddOf(data)) return {};
    const { model, command } = saving(data, {
      _tag: 'Add',
      title: data.model.draft.trim(),
    });
    return { model: { ...model, draft: '' }, command };
  },
  Marked: ({ id, done }, data) => changing(data, { _tag: 'Mark', id, done }),
  Removed: ({ id }, data) => changing(data, { _tag: 'Remove', id }),
  RetryAsked: ({ change }, data) =>
    data.props.computer.reachable ? saving(data, change) : {},
  Dropped: ({ change }, { model, props }) => ({
    model: { unsaved: without(model.unsaved, props.computer.id, change) },
  }),
  Failed: ({ computer, change }, { model }) =>
    !isLatestOf(model, computer, change)
      ? {}
      : {
          model: {
            unsaved: [
              { computer, change },
              ...without(model.unsaved, computer, change),
            ],
          },
        },
};
