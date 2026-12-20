import type { InstanceOf } from '@kestack/kabuki/types';
import type { ComputersShape } from '../shape.ts';

type Known = InstanceOf<typeof ComputersShape>['data']['known']['value'];

interface Seen {
  readonly data?: { readonly known?: { readonly value: Known } };
}

const readOf = ({ data }: Seen): Known =>
  data?.known?.value ?? { _tag: 'Pending' };

const knownOf = (seen: Seen) => {
  const read = readOf(seen);
  return read._tag === 'Pending' ? null : (read.value?.computers ?? null);
};

export const onlineOf = (seen: Seen) =>
  (knownOf(seen) ?? []).flatMap(({ computerId, name, status }) =>
    status._tag === 'Online'
      ? [{ computerId, name, address: status.address, key: status.key }]
      : [],
  );

export const rowsOf = (seen: Seen) =>
  (knownOf(seen) ?? []).map(({ computerId, name, status }) => ({
    computerId,
    name,
    away: status._tag === 'Offline' ? status.why : null,
  }));

export const isLoading = (seen: Seen) => readOf(seen)._tag === 'Pending';

export const failureOf = (seen: Seen) => {
  const read = readOf(seen);
  return read._tag === 'Failure' ? read.error.message : null;
};

export const isEmpty = (seen: Seen) =>
  !isLoading(seen) && failureOf(seen) === null && rowsOf(seen).length === 0;

export type Row = ReturnType<typeof rowsOf>[number];
