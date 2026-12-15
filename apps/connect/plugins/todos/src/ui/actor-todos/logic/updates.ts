import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';
import { Changes, RemoveTodo, SetDone } from '../../replica/index.ts';
import {
  failedOf,
  rowOf,
  type TodosShape,
  unsavedOf,
  withLatest,
} from './shared/index.ts';

type Data = InstanceOf<typeof TodosShape>;

export const init: InitOf<typeof TodosShape> = () => ({
  model: { latest: [] },
});

const isWritable = (data: Data, id: string) =>
  rowOf(data, id)?.writable === true;

const dropped = (data: Data, id: string, except: string | null = null) =>
  failedOf(data, id)
    .filter((change) => change.id !== except)
    .map((change) => Changes.dismiss(change.id));

const changing = (data: Data, id: string, done: boolean | null) => {
  if (!isWritable(data, id)) return {};
  const todo = { computer: data.props.computer.id, id };
  return {
    model: { latest: withLatest(data.model.latest, { ...todo, done }) },
    command: [
      ...dropped(data, id),
      done === null ? RemoveTodo.run(todo) : SetDone.run({ ...todo, done }),
    ],
  };
};

export const updates: UpdatesOf<typeof TodosShape> = {
  Marked: ({ id, done }, data) => changing(data, id, done),
  Removed: ({ id }, data) => changing(data, id, null),
  RetryAsked: ({ id }, data) => {
    const unsaved = unsavedOf(data, id);
    return unsaved !== null && isWritable(data, id)
      ? { command: [...dropped(data, id, unsaved), Changes.retry(unsaved)] }
      : {};
  },
  Dropped: ({ id }, data) => ({ command: dropped(data, id) }),
};
