import type { InstanceOf } from '@kestack/kabuki/types';
import {
  type FlatInstance,
  flatOf,
  keyOf,
  type PluginInstances,
} from '@kestack/connect-plugin/ui';
import type { TodoListShape } from './shape.ts';

type Data = InstanceOf<typeof TodoListShape>;

export interface Place {
  readonly key: string;
  readonly label: string;
  readonly computer: string;
  readonly reachable: boolean;
}

export interface Shown {
  readonly id: string;
  readonly todo: string;
  readonly place: string;
  readonly title: string;
  readonly done: boolean;
  readonly createdAt: number;
  readonly where: string;
  readonly writable: boolean;
}

const labelOf = (instance: FlatInstance, alone: boolean) =>
  alone ? instance.computerName : `${instance.computerName} · ${instance.name}`;

export const placesOf = (
  instances: PluginInstances | null,
): ReadonlyArray<Place> => {
  if (instances === null) return [];
  const flat = flatOf(instances);
  const count = new Map<string, number>();
  for (const instance of flat)
    count.set(instance.computer, (count.get(instance.computer) ?? 0) + 1);
  return flat.map((instance) => ({
    key: keyOf(instance),
    label: labelOf(instance, count.get(instance.computer) === 1),
    computer: instance.computerName,
    reachable: instances.online && instance.reachable,
  }));
};

export const placeKeysOf = (
  instances: PluginInstances | null,
  reachable: boolean,
) =>
  placesOf(instances)
    .filter((place) => place.reachable === reachable)
    .map((place) => place.key);

const places = ({ props }: Data) => placesOf(props.instances);

export const heardOf = ({ props }: Data) => props.instances !== null;

export const onlineOf = ({ props }: Data) => props.instances?.online ?? true;

export const savedAtOf = ({ props }: Data) => props.instances?.savedAt ?? null;

export const isPending = ({ data, props }: Data) =>
  data.live.value._tag === 'Pending' &&
  placeKeysOf(props.instances, true).length > 0;

type Read = Data['data']['live']['value'];

const rowsOf = (result: Read) =>
  result._tag === 'Pending' ? [] : (result.value ?? []);

export const shownOf = (self: Data): ReadonlyArray<Shown> => {
  const rows = [
    ...rowsOf(self.data.live.value),
    ...rowsOf(self.data.away.value),
  ].sort((a, b) => b.createdAt - a.createdAt);
  const known = new Map(places(self).map((place) => [place.key, place]));
  return rows.flatMap((row) => {
    const place = known.get(row.place);
    return place === undefined
      ? []
      : [
          {
            id: row.id,
            todo: row.todo,
            place: row.place,
            title: row.title,
            done: row.done,
            createdAt: row.createdAt,
            where: place.label,
            writable: place.reachable,
          },
        ];
  });
};

export const openOf = (data: Data) =>
  shownOf(data).filter((todo) => !todo.done);

export const doneOf = (data: Data) => shownOf(data).filter((todo) => todo.done);

export const targetsOf = (data: Data) =>
  places(data).filter((place) => place.reachable);

export const targetOf = (data: Data): Place | null => {
  const targets = targetsOf(data);
  return (
    targets.find((place) => place.key === data.model.target) ??
    targets[0] ??
    null
  );
};

export const awayOf = (data: Data) => {
  if (!onlineOf(data)) return [];
  const names = places(data)
    .filter((place) => !place.reachable)
    .map((place) => place.computer);
  return [...new Set(names)];
};

export const computerCountOf = (data: Data) =>
  new Set(places(data).map((place) => place.computer)).size;

export const whyNotAddOf = (data: Data): string | null => {
  if (!heardOf(data)) return null;
  if (!onlineOf(data))
    return 'You’re offline. You can add to-dos once you’re back.';
  if (places(data).length === 0) return 'No Computer runs Todos yet.';
  if (targetOf(data) === null)
    return 'None of your Computers can be reached right now.';
  return null;
};

export const canAddOf = (data: Data) =>
  !data.model.adding &&
  data.model.draft.trim() !== '' &&
  whyNotAddOf(data) === null;

export const rowOf = (data: Data, id: string) =>
  shownOf(data).find((todo) => todo.id === id) ?? null;
