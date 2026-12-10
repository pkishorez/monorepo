import type { InstanceOf } from '@kestack/kabuki/types';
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
  (data.data.computers.value ?? []).map((computer) => ({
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

export const heardOf = (data: Data) => data.data.computers.value !== null;

export const pickedOf = (data: Data) =>
  pickOf(placesOf(data), [data.model.picked, data.data.remembered.value]);

export const switchesOf = (data: Data) => placesOf(data).length > 1;

const todosAt = (data: Data, key: string) =>
  data.data.everywhere.value[key] ?? null;

export const isPending = (data: Data) => {
  const picked = pickedOf(data);
  return picked !== null && todosAt(data, picked.key) === null;
};

export const shownOf = (data: Data): ReadonlyArray<Shown> => {
  const picked = pickedOf(data);
  if (picked === null) return [];
  return (todosAt(data, picked.key) ?? []).map((todo) => ({
    ...todo,
    writable: picked.reachable,
  }));
};

export const openOf = (data: Data) =>
  shownOf(data).filter((todo) => !todo.done);

export const doneOf = (data: Data) => shownOf(data).filter((todo) => todo.done);

export const listedOf = (data: Data): ReadonlyArray<Listed> =>
  placesOf(data).map((place) => ({
    ...place,
    count: (todosAt(data, place.key) ?? []).filter((todo) => !todo.done).length,
  }));

export const whyNotAddOf = (data: Data): string | null => {
  if (!heardOf(data)) return null;
  const picked = pickedOf(data);
  if (picked === null) return 'No Computer runs Todos yet.';
  if (!picked.reachable)
    return `Can’t reach ${picked.computer}, so nothing can be added here for now.`;
  return null;
};

export const canAddOf = (data: Data) =>
  !data.model.adding &&
  data.model.draft.trim() !== '' &&
  whyNotAddOf(data) === null;

export const rowOf = (data: Data, id: string) =>
  shownOf(data).find((todo) => todo.id === id) ?? null;
