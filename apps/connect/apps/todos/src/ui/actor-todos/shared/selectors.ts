import {
  computerForNew,
  howIsThing,
  rowsTogether,
  thingLine,
} from '@kestack/connect-sdk/ui';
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

export const todoRows = ({ data }: Pick<Seen, 'data'>) => {
  const { rows, status } = rowsTogether(data.todos.value);
  return {
    status,
    rows: [...rows].sort((left, right) =>
      left.row.createdAt.localeCompare(right.row.createdAt),
    ),
  };
};

export const placeForNew = ({ data, state }: Seen) =>
  computerForNew(
    data.computers.value,
    state._tag === 'Adding' ? state.computerId : null,
  );

export const todoToDelete = ({ data, state }: Seen) =>
  state._tag === 'Deleting'
    ? todoRows({ data }).rows.find(
        ({ computer, row }) =>
          computer.computerId === state.computerId &&
          row.todoId === state.todoId,
      )
    : undefined;
