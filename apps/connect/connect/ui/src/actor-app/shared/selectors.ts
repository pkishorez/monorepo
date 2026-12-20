import type { InstanceOf } from '@kestack/kabuki/types';
import type { AppShape } from '../shape.ts';

type Data = InstanceOf<typeof AppShape>['data'];
type Read = Data['cloud']['value'] | Data['connectServer']['value'];

interface Seen {
  readonly data?: {
    readonly cloud?: { readonly value: Data['cloud']['value'] };
    readonly connectServer?: { readonly value: Data['connectServer']['value'] };
  };
}

const partOf = (name: string, read: Read | undefined) => ({
  name,
  status: read?._tag ?? 'Pending',
  about: read === undefined || read._tag === 'Pending' ? null : read.value,
});

export type Part = ReturnType<typeof partOf>;

export const partsOf = ({ data }: Seen): ReadonlyArray<Part> => [
  partOf('Cloud', data?.cloud?.value),
  partOf('Connect server', data?.connectServer?.value),
];

export const awayOf = (seen: Seen) =>
  partsOf(seen).flatMap(({ name, status }) =>
    status === 'Failure' ? [name] : [],
  );

export const pendingOf = (seen: Seen) =>
  partsOf(seen).flatMap(({ name, status }) =>
    status === 'Pending' ? [name] : [],
  );

export const outdatedBy = (seen: Seen) =>
  partsOf(seen).flatMap(({ name, about }) =>
    about !== null && about.compatibility === 'caller-too-old' ? [name] : [],
  );

export const isAllReached = (seen: Seen) =>
  partsOf(seen).every(({ status }) => status === 'Success');
