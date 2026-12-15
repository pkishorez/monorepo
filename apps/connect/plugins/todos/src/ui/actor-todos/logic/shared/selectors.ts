import type { InstanceOf } from '@kestack/kabuki/types';
import type { Change, TodosShape } from './shape.ts';

type Data = InstanceOf<typeof TodosShape>;

export interface Shown {
  readonly id: string;
  readonly title: string;
  readonly done: boolean;
  readonly createdAt: number;
  readonly writable: boolean;
  readonly unsaved: boolean;
}

const sameTodo = (one: Omit<Change, 'done'>, other: Omit<Change, 'done'>) =>
  one.computer === other.computer && one.id === other.id;

export const withLatest = (
  latest: ReadonlyArray<Change>,
  change: Change,
): ReadonlyArray<Change> => [
  change,
  ...latest.filter((each) => !sameTodo(each, change)),
];

export const failedOf = ({ data, props }: Data, id: string) =>
  data.changes.value.filter(
    ({ status, args }) =>
      status === 'failed' &&
      sameTodo(args, { computer: props.computer.id, id }),
  );

export const unsavedOf = (data: Data, id: string): string | null => {
  const failed = failedOf(data, id).at(-1);
  if (failed === undefined) return null;
  const latest = data.model.latest.find((each) => sameTodo(each, failed.args));
  const done = failed._tag === 'SetDone' ? failed.args.done : null;
  return latest?.done === done ? failed.id : null;
};

const resultOf = ({ data }: Data) =>
  data.todos.status === 'ready' ? data.todos.value : null;

export const isPending = (data: Data) => {
  const result = resultOf(data);
  return result === null || result._tag === 'Pending';
};

const shownOf = (data: Data): ReadonlyArray<Shown> => {
  const result = resultOf(data);
  if (result === null || result._tag === 'Pending') return [];
  return (result.value ?? []).map(({ id, title, done, createdAt }) => ({
    id,
    title,
    done,
    createdAt,
    writable: data.props.computer.reachable,
    unsaved: unsavedOf(data, id) !== null,
  }));
};

export const openOf = (data: Data) =>
  shownOf(data).filter((todo) => !todo.done);

export const doneOf = (data: Data) => shownOf(data).filter((todo) => todo.done);

export const rowOf = (data: Data, id: string) =>
  shownOf(data).find((todo) => todo.id === id) ?? null;
