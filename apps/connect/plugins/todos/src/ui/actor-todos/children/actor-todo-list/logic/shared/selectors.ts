import type { InstanceOf } from '@kestack/kabuki/types';
import type { PluginComputers } from '@kestack/connect-plugin/ui';
import type { TodoListShape } from './shape.ts';

type Data = InstanceOf<typeof TodoListShape>;

export interface Place {
  readonly key: string;
  readonly computer: string;
  readonly reachable: boolean;
}

export interface Listed extends Place {
  readonly open: number;
}

export interface Shown {
  readonly id: string;
  readonly todo: string;
  readonly place: string;
  readonly title: string;
  readonly done: boolean;
  readonly createdAt: number;
  readonly writable: boolean;
}

export const placesOf = (
  computers: PluginComputers | null,
): ReadonlyArray<Place> =>
  computers === null
    ? []
    : computers.computers.map((computer) => ({
        key: computer.id,
        computer: computer.name,
        reachable: computers.online && computer.reachable,
      }));

export const placeKeysOf = (
  computers: PluginComputers | null,
  reachable: boolean,
) =>
  placesOf(computers)
    .filter((place) => place.reachable === reachable)
    .map((place) => place.key);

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

const places = ({ props }: Data) => placesOf(props.computers);

export const heardOf = ({ props }: Data) => props.computers !== null;

export const onlineOf = ({ props }: Data) => props.computers?.online ?? true;

export const savedAtOf = ({ props }: Data) => props.computers?.savedAt ?? null;

export const pickedOf = (data: Data) =>
  pickOf(places(data), [data.model.picked, data.data.remembered.value]);

export const switchesOf = (data: Data) => places(data).length > 1;

type Read = Data['data']['live']['value'];

const rowsOf = (result: Read) =>
  result._tag === 'Pending' ? [] : (result.value ?? []);

export const isPending = (data: Data) =>
  pickedOf(data)?.reachable === true && data.data.live.value._tag === 'Pending';

const everyRowOf = (data: Data) => [
  ...rowsOf(data.data.live.value),
  ...rowsOf(data.data.away.value),
];

export const shownOf = (data: Data): ReadonlyArray<Shown> => {
  const picked = pickedOf(data);
  if (picked === null) return [];
  return everyRowOf(data)
    .filter((row) => row.place === picked.key)
    .sort((a, b) => b.createdAt - a.createdAt)
    .map((row) => ({
      id: row.id,
      todo: row.todo,
      place: row.place,
      title: row.title,
      done: row.done,
      createdAt: row.createdAt,
      writable: picked.reachable,
    }));
};

export const openOf = (data: Data) =>
  shownOf(data).filter((todo) => !todo.done);

export const doneOf = (data: Data) => shownOf(data).filter((todo) => todo.done);

export const listedOf = (data: Data): ReadonlyArray<Listed> => {
  const open = new Map<string, number>();
  for (const row of everyRowOf(data))
    if (!row.done) open.set(row.place, (open.get(row.place) ?? 0) + 1);
  return places(data).map((place) => ({
    ...place,
    open: open.get(place.key) ?? 0,
  }));
};

export const whyNotAddOf = (data: Data): string | null => {
  if (!heardOf(data)) return null;
  if (!onlineOf(data))
    return 'You’re offline. You can add to-dos once you’re back.';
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
