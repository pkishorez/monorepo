import type { InstanceOf } from '@kestack/kabuki/types';
import type { ComputerShape } from '../shape.ts';

type Data = InstanceOf<typeof ComputerShape>['data'];

interface Seen {
  readonly data?: {
    readonly hello?: { readonly value: Data['hello']['value'] };
    readonly apps?: { readonly value: Data['apps']['value'] };
  };
}

type Status = NonNullable<
  Extract<Data['apps']['value'], { readonly _tag: 'Success' }>['value']
>['apps'][number]['status'];

export const greeting = ({ data }: Seen) => {
  const read = data?.hello?.value;
  if (read === undefined || read._tag === 'Pending') return null;
  if (read._tag === 'Success') return read.value.said;
  return read.value === null
    ? `Can’t reach it: ${read.error.message}`
    : read.value.said;
};

const appsSeen = ({ data }: Seen) => {
  const read = data?.apps?.value;
  if (read === undefined || read._tag === 'Pending') return null;
  return read.value;
};

const statusLine = (version: string, status: Status) => {
  switch (status._tag) {
    case 'Downloading':
      return `Downloading ${version}`;
    case 'Starting':
      return `Starting ${version}`;
    case 'Running':
      return `Running ${version}`;
    case 'Updating':
      return `Running ${version}, updating to ${status.to}`;
    case 'Crashed':
      return `Crashed: ${status.why}`;
    case 'Outdated':
      return `Can’t run here: ${status.why}`;
  }
};

const computerName = (names: Readonly<Record<string, string>>, id: string) =>
  names[id] ?? id;

export const appLines = (seen: Seen, names: Readonly<Record<string, string>>) =>
  (appsSeen(seen)?.apps ?? []).map(({ id, version, status }) => ({
    id,
    name: computerName(names, id),
    line: statusLine(version, status),
    crashed: status._tag === 'Crashed' || status._tag === 'Outdated',
  }));

export const leftBehind = (
  seen: Seen,
  names: Readonly<Record<string, string>>,
  deleting: ReadonlyArray<string>,
) =>
  (appsSeen(seen)?.leftBehind ?? []).map((id) => ({
    id,
    name: computerName(names, id),
    deleting: deleting.includes(id),
  }));

export type AppLine = ReturnType<typeof appLines>[number];
export type LeftBehind = ReturnType<typeof leftBehind>[number];
