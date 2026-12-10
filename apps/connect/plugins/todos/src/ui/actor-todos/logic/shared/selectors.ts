import type { InstanceOf } from '@kestack/kabuki/types';
import { Plugin } from '@kestack/connect-plugin/ui';
import type { TodosShape } from './shape.ts';

type Data = InstanceOf<typeof TodosShape>;

export interface Place {
  readonly key: string;
  readonly computer: string;
  readonly reachable: boolean;
}

export interface Listed extends Place {
  readonly count: number;
}

export interface Shown {
  readonly id: string;
  readonly title: string;
  readonly done: boolean;
  readonly createdAt: number;
  readonly writable: boolean;
}

export const placesOf = (data: Data): ReadonlyArray<Place> =>
  Plugin.computersOf(data.data.computers.value).map((computer) => ({
    key: computer.id,
    computer: computer.name,
    reachable: computer.online,
  }));

export const pickOf = (
  places: ReadonlyArray<Place>,
  wanted: ReadonlyArray<string | null>,
): Place | null => {
  for (const key of wanted) {
    const found = places.find((place) => place.key === key);
    if (found !== undefined) return found;
  }
  return places.find((place) => place.reachable) ?? places[0] ?? null;
};

export const heardOf = (data: Data) =>
  data.data.computers.value._tag !== 'Pending';

export const pickedOf = (data: Data) =>
  pickOf(placesOf(data), [
    data.model.picked,
    Plugin.pickedOf(data.data.picked.value),
  ]);

export const settlingOf = (data: Data): ReadonlyArray<string> => {
  const picked = pickedOf(data);
  return picked === null || picked.key === data.model.picked
    ? []
    : [picked.key];
};

export const switchesOf = (data: Data) => placesOf(data).length > 1;

const resultOf = (data: Data) => {
  const picked = pickedOf(data);
  const entry = data.data.todos;
  return picked === null ||
    picked.key !== data.model.picked ||
    entry.status !== 'ready'
    ? null
    : entry.value;
};

export const isPending = (data: Data) => {
  const picked = pickedOf(data);
  if (picked === null || !picked.reachable) return false;
  const result = resultOf(data);
  return result === null || result._tag === 'Pending';
};

export const shownOf = (data: Data): ReadonlyArray<Shown> => {
  const picked = pickedOf(data);
  const result = resultOf(data);
  if (picked === null || result === null || result._tag === 'Pending')
    return [];
  return (result.value ?? []).map((todo) => ({
    id: todo.id,
    title: todo.title,
    done: todo.done,
    createdAt: todo.createdAt,
    writable: picked.reachable && todo._meta !== undefined,
  }));
};

export const openOf = (data: Data) =>
  shownOf(data).filter((todo) => !todo.done);

export const doneOf = (data: Data) => shownOf(data).filter((todo) => todo.done);

export const listedOf = (data: Data): ReadonlyArray<Listed> => {
  const picked = pickedOf(data);
  const open = openOf(data).length;
  return placesOf(data).map((place) => ({
    ...place,
    count: place.key === picked?.key ? open : 0,
  }));
};

export const whyNotAddOf = (data: Data): string | null => {
  if (!heardOf(data)) return null;
  const picked = pickedOf(data);
  if (picked === null) return 'No Computer runs Todos yet.';
  if (!picked.reachable)
    return `Can’t reach ${picked.computer}, so nothing can be added here for now.`;
  return null;
};

export const canAddOf = (data: Data) =>
  data.model.draft.trim() !== '' && whyNotAddOf(data) === null;

export const rowOf = (data: Data, id: string) =>
  shownOf(data).find((todo) => todo.id === id) ?? null;
