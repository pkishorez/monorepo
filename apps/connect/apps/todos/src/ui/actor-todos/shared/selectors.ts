import {
  changeFailed,
  howIsThing,
  howSaved,
  rowsTogether,
  shownComputers,
  thingLine,
} from '@kestack/connect-sdk/ui';
import type { Computer } from '@kestack/connect-sdk/ui';
import type { InstanceOf } from '@kestack/kabuki/types';
import type { TodosShape } from '../shape.ts';

type Seen = Pick<InstanceOf<typeof TodosShape>, 'data' | 'state'>;

export const isBlank = (title: string) => title.trim() === '';

export const isThing = (
  { data }: Pick<Seen, 'data'>,
  computerId: string,
  todoId: string,
) =>
  data.thing.value?.computerId === computerId && data.thing.value.id === todoId;

export const problemWithThing = ({ data }: Pick<Seen, 'data'>) => {
  const thing = data.thing.value;
  const computers = data.computers.value;
  if (thing === null) return null;
  const how = howIsThing(
    thing,
    computers,
    data.todos.value,
    ({ todoId }) => todoId,
  );
  return thingLine(how, 'todo', thing, computers);
};

export const hasNoComputer = ({ data }: Pick<Seen, 'data'>) =>
  data.computers.value?.all.length === 0;

type Change = NonNullable<Seen['data']['changes']['value']>[number];

type ReadableChange = Exclude<Change, { readonly status: 'unreadable' }>;

interface TodoRow {
  readonly computer: Computer;
  readonly row: {
    readonly todoId: string;
    readonly title: string;
    readonly done: boolean;
    readonly createdAt: string;
  };
}

const readableChanges = ({ data }: Pick<Seen, 'data'>) =>
  (data.changes.value ?? []).filter(
    (change): change is ReadableChange => change.status !== 'unreadable',
  );

const isOn =
  ({ computer, row }: TodoRow) =>
  ({ args }: ReadableChange) =>
    args.computerId === computer.computerId && args.todoId === row.todoId;

const notAdded = (self: Pick<Seen, 'data'>): ReadonlyArray<TodoRow> =>
  readableChanges(self).flatMap((change) => {
    if (change._tag !== 'AddTodo' || change.status !== 'failed') return [];
    const { computerId, ...row } = change.args;
    return shownComputers(self.data.computers.value)
      .filter((computer) => computer.computerId === computerId)
      .map((computer) => ({ computer, row }));
  });

const changesOf = (self: Pick<Seen, 'data'>, todo: TodoRow) =>
  readableChanges(self).filter(isOn(todo));

const lastFailed = (changes: ReadonlyArray<ReadableChange>) =>
  changes.findLast(({ status }) => status === 'failed') ?? null;

export const todoRows = (self: Pick<Seen, 'data'>) => {
  const { rows, status } = rowsTogether(self.data.todos.value);
  const missing = notAdded(self);
  return {
    status,
    rows: [...rows, ...missing]
      .map((todo) => {
        const changes = changesOf(self, todo);
        return {
          ...todo,
          saving: howSaved(changes, todo.computer),
          failedId: lastFailed(changes)?.id ?? null,
          isAdded: !missing.some(({ row }) => row === todo.row),
        };
      })
      .sort((left, right) =>
        left.row.createdAt.localeCompare(right.row.createdAt),
      ),
  };
};

export const placesForNew = ({
  data,
}: Pick<Seen, 'data'>): ReadonlyArray<Computer> => {
  const known = (data.todos.value ?? []).filter(
    ({ reachable, read }) => reachable || read._tag === 'Success',
  );
  return [
    ...known.filter(({ reachable }) => reachable),
    ...known.filter(({ reachable }) => !reachable),
  ];
};

export const placeForNew = (self: Seen) => {
  const places = placesForNew(self);
  const picked = self.state._tag === 'Adding' ? self.state.computerId : null;
  return (
    places.find(({ computerId }) => computerId === picked) ?? places[0] ?? null
  );
};

const tried = (change: ReadableChange) => {
  if (change._tag === 'AddTodo') return 'Add it';
  if (change._tag === 'DeleteTodo') return 'Delete it';
  return change.args.done === false ? 'Mark it not done' : 'Mark it done';
};

export const openNotSaved = (self: Seen) => {
  const { state } = self;
  if (state._tag !== 'NotSavedOpen') return null;
  const change = readableChanges(self).find(({ id }) => id === state.changeId);
  if (change === undefined || change.error === null) return null;
  const todo = todoRows(self).rows.find((one) => isOn(one)(change));
  return todo === undefined
    ? null
    : {
        title: `“${todo.row.title}” is not saved`,
        why: `${changeFailed(change.error).why}.`,
        tried: tried(change),
        on: todo.computer.name,
        at: change.createdAt,
      };
};
