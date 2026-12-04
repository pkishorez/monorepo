import type { InstanceOf } from '@kestack/kabuki/types';
import { keyOf } from '@kestack/connect-plugin/ui';
import {
  blockLineOf,
  blockOf,
  placeOf,
} from '../../../../logic/shared/index.ts';
import type { ProjectPickerShape } from './shape.ts';

type Data = InstanceOf<typeof ProjectPickerShape>;

const collator = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: 'base',
});

export const keysOf = ({ props }: Pick<Data, 'props'>) => ({
  keys: props.instances.map(keyOf),
});

export const computersOf = ({ props }: Data) =>
  props.instances.map((instance) => {
    const block = blockOf(props.online, instance);
    const place = placeOf(instance);
    return {
      key: keyOf(instance),
      place,
      why: block === null ? null : blockLineOf(block, place),
    };
  });

export const projectsOf = (data: Data) => {
  const result = data.data.projects.value;
  const rows = result._tag === 'Pending' ? [] : (result.value ?? []);
  const computers = new Map(
    computersOf(data).map((computer) => [computer.key, computer]),
  );
  return rows
    .map((row) => ({
      key: row.key,
      id: row.id,
      name: row.name,
      path: row.path,
      place: computers.get(row.key)?.place ?? row.key,
      why: computers.get(row.key)?.why ?? null,
    }))
    .toSorted(
      (a, b) =>
        collator.compare(a.name, b.name) || collator.compare(a.place, b.place),
    );
};

export const isListingProjects = ({ data }: Data) =>
  data.projects.value._tag === 'Pending';

export const browsingOf = ({ model }: Data) =>
  model.browsing === null ? [] : [model.browsing];

export const browserPropsOf = (data: Data) => {
  const key = data.model.browsing;
  const computer = computersOf(data).find((each) => each.key === key);
  return {
    place: computer?.place ?? key ?? '',
    writable: computer !== undefined && computer.why === null,
  };
};

export const canUse = (data: Data, key: string) =>
  computersOf(data).some(
    (computer) => computer.key === key && computer.why === null,
  );
