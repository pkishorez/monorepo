import type { InstanceOf } from '@kestack/kabuki/types';
import type { AppShape } from './shape.ts';

type Data = InstanceOf<typeof AppShape>['data'];
type Read = Data['connectUi']['value'] | Data['todosServer']['value'];

interface Seen {
  readonly data?: {
    readonly connectUi?: { readonly value: Data['connectUi']['value'] };
    readonly todosServer?: { readonly value: Data['todosServer']['value'] };
  };
}

const partOf = (name: string, read: Read | undefined) => ({
  name,
  status: read?._tag ?? 'Pending',
  about: read === undefined || read._tag === 'Pending' ? null : read.value,
});

export type Part = ReturnType<typeof partOf>;

export const partsOf = ({ data }: Seen): ReadonlyArray<Part> => [
  partOf('Connect UI', data?.connectUi?.value),
  partOf('Todos server', data?.todosServer?.value),
];

export const awayOf = (seen: Seen) =>
  partsOf(seen).flatMap(({ name, status }) =>
    status === 'Failure' ? [name] : [],
  );

export const isAllReached = (seen: Seen) =>
  partsOf(seen).every(({ status }) => status === 'Success');
