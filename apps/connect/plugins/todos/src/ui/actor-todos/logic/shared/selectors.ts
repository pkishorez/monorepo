import type { InstanceOf } from '@kestack/kabuki/types';
import type { Change, TodosShape } from './shape.ts';

type Data = InstanceOf<typeof TodosShape>;

export interface Shown {
  readonly id: string;
  readonly title: string;
  readonly done: boolean;
  readonly createdAt: number;
  readonly writable: boolean;
  readonly unsaved: Change | null;
}

const unsavedOf = ({ model, props }: Data): ReadonlyArray<Change> =>
  model.unsaved
    .filter(({ computer }) => computer === props.computer.id)
    .map(({ change }) => change);

const resultOf = ({ data }: Data) =>
  data.todos.status === 'ready' ? data.todos.value : null;

export const isPending = (data: Data) => {
  const result = resultOf(data);
  return result === null || result._tag === 'Pending';
};

const shownOf = (data: Data): ReadonlyArray<Shown> => {
  const result = resultOf(data);
  if (result === null || result._tag === 'Pending') return [];
  const { reachable } = data.props.computer;
  const unsaved = unsavedOf(data);
  return (result.value ?? []).map((todo) => ({
    id: todo.id,
    title: todo.title,
    done: todo.done,
    createdAt: todo.createdAt,
    writable: reachable && todo._meta !== undefined,
    unsaved: unsaved.find((each) => each.id === todo.id) ?? null,
  }));
};

export const openOf = (data: Data) =>
  shownOf(data).filter((todo) => !todo.done);

export const doneOf = (data: Data) => shownOf(data).filter((todo) => todo.done);

export const rowOf = (data: Data, id: string) =>
  shownOf(data).find((todo) => todo.id === id) ?? null;
