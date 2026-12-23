import type { InstanceOf } from '@kestack/kabuki/types';
import type { ComputersShape } from '../shape.ts';

type Data = InstanceOf<typeof ComputersShape>['data'];

type Known = Data['known']['value'];

interface Seen {
  readonly data?: {
    readonly known?: { readonly value: Known };
    readonly releases?: { readonly value: Data['releases']['value'] };
  };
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

export const reachesTo = (seen: Seen, computerId: string) =>
  onlineComputers(seen)
    .filter((computer) => computer.computerId === computerId)
    .map(({ address, key }) => ({ address, key }));

export const computerRows = (seen: Seen) =>
  (knownOf(seen) ?? []).map(({ computerId, name, status, problem }) => ({
    computerId,
    name,
    state: status._tag,
    away:
      status._tag === 'Offline'
        ? (problem ?? status.why)
        : 'Stopped. Its Apps and their data are kept.',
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

export const appNames = ({ data }: Seen): Readonly<Record<string, string>> => {
  const read = data?.releases?.value;
  const releases =
    read === undefined || read._tag === 'Pending' ? null : read.value;
  return Object.fromEntries(
    (releases?.apps ?? []).map(({ id, name }) => [id, name]),
  );
};
