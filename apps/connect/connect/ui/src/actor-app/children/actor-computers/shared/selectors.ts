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

export const onlineComputers = (seen: Seen) =>
  (knownOf(seen) ?? []).flatMap(({ computerId, name, status }) =>
    status._tag === 'Online'
      ? [{ computerId, name, address: status.address, key: status.key }]
      : [],
  );

export const computerRows = (seen: Seen) =>
  (knownOf(seen) ?? []).map(({ computerId, name, status }) => ({
    computerId,
    name,
    away: status._tag === 'Offline' ? status.why : null,
  }));

export const isLoading = (seen: Seen) => readOf(seen)._tag === 'Pending';

export const failureMessage = (seen: Seen) => {
  const read = readOf(seen);
  return read._tag === 'Failure' ? read.error.message : null;
};

export const isEmpty = (seen: Seen) =>
  !isLoading(seen) &&
  failureMessage(seen) === null &&
  computerRows(seen).length === 0;

export type Row = ReturnType<typeof computerRows>[number];
