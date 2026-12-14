import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';
import { save } from './commands.ts';
import {
  type Change,
  rowOf,
  type TodosShape,
  type Unsaved,
} from './shared/index.ts';

type Data = InstanceOf<typeof TodosShape>;

type Model = Data['model'];

const without = <A extends Unsaved>(
  unsaved: ReadonlyArray<A>,
  computer: string,
  change: Change,
) =>
  unsaved.filter(
    (each) => each.computer !== computer || each.change.id !== change.id,
  );

const startedOf = (model: Model, computer: string, change: Change) => ({
  latest: [{ computer, change }, ...without(model.latest, computer, change)],
  unsaved: without(model.unsaved, computer, change),
});

const isLatestOf = ({ latest }: Model, computer: string, change: Change) =>
  latest.some(
    (each) =>
      each.computer === computer &&
      JSON.stringify(each.change) === JSON.stringify(change),
  );

export const init: InitOf<typeof TodosShape> = () => ({
  model: { latest: [], unsaved: [] },
});

const saving = ({ model, props }: Data, change: Change) => ({
  model: startedOf(model, props.computer.id, change),
  command: save({ computer: props.computer.id, change }),
});

const changing = (data: Data, change: Change) =>
  rowOf(data, change.id)?.writable === true ? saving(data, change) : {};

export const updates: UpdatesOf<typeof TodosShape> = {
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
