import type { InstanceOf } from '@kestack/kabuki/types';
import type { Asked, Change, TodosShape } from './shape.ts';

type Data = InstanceOf<typeof TodosShape>;

type Full = Data['model'];

export interface Shown {
  readonly id: string;
  readonly title: string;
  readonly done: boolean;
  readonly createdAt: number;
  readonly writable: boolean;
  readonly unsaved: Change | null;
}

export const sameTarget = (one: Change, other: Change) =>
  one._tag === 'Add' || other._tag === 'Add'
    ? one._tag === other._tag &&
      'title' in one &&
      'title' in other &&
      one.title === other.title
    : one.id === other.id;

const unsavedOf = ({ model, props }: Data): ReadonlyArray<Change> =>
  model.unsaved
    .filter(({ computer }) => computer === props.computer.id)
    .map(({ change }) => change);

export const without = <A extends Asked>(
  unsaved: ReadonlyArray<A>,
  computer: string,
  change: Change,
) =>
  unsaved.filter(
    (each) => each.computer !== computer || !sameTarget(each.change, change),
  );

export const startedOf = (
  model: Pick<Full, 'latest' | 'unsaved'>,
  computer: string,
  change: Change,
) => ({
  latest: [{ computer, change }, ...without(model.latest, computer, change)],
  unsaved: without(model.unsaved, computer, change),
});

export const isLatestOf = (
  { latest }: Pick<Full, 'latest'>,
  computer: string,
  change: Change,
) =>
  latest.some(
    (each) =>
      each.computer === computer &&
      JSON.stringify(each.change) === JSON.stringify(change),
  );

const resultOf = ({ data }: Data) =>
  data.todos.status === 'ready' ? data.todos.value : null;

export const isPending = (data: Data) => {
  const result = resultOf(data);
  return result === null || result._tag === 'Pending';
};

export const shownOf = (data: Data): ReadonlyArray<Shown> => {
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
    unsaved:
      unsaved.find((each) => each._tag !== 'Add' && each.id === todo.id) ??
      null,
  }));
};

const unaddedOf = (data: Data): ReadonlyArray<Shown> =>
  unsavedOf(data).flatMap((change) =>
    change._tag === 'Add'
      ? [
          {
            id: `unsaved:${change.title}`,
            title: change.title,
            done: false,
            createdAt: 0,
            writable: false,
            unsaved: change,
          },
        ]
      : [],
  );

export const openOf = (data: Data) => [
  ...unaddedOf(data),
  ...shownOf(data).filter((todo) => !todo.done),
];

export const doneOf = (data: Data) => shownOf(data).filter((todo) => todo.done);

export const canAddOf = ({ model, props }: Data) =>
  model.draft.trim() !== '' && props.computer.reachable;

export const rowOf = (data: Data, id: string) =>
  shownOf(data).find((todo) => todo.id === id) ?? null;
