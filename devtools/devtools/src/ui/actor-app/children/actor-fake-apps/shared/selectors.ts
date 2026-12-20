import type { InstanceOf } from '@kestack/kabuki/types';
import { fakeAppAt, openOf } from '../../../shared/index.js';
import type { FakeAppsShape } from '../shape.js';

type FakeApps = InstanceOf<typeof FakeAppsShape>;
type Read = FakeApps['data']['known']['value'];

interface Seen {
  readonly data?: {
    readonly known?: { readonly value: Read };
    readonly open?: { readonly value: FakeApps['data']['open']['value'] };
  };
}

const NONE = [] as const;

export const readOf = ({ data }: Seen): Read =>
  data?.known?.value ?? { _tag: 'Pending' };

const knownOf = (seen: Seen) => {
  const read = readOf(seen);
  return read._tag === 'Pending' ? undefined : read.value;
};

export const runningOf = (seen: Seen) => knownOf(seen)?.running ?? NONE;

export const keptOf = (seen: Seen) => knownOf(seen)?.kept ?? NONE;

export const urlOf = (seen: Seen, id: string) =>
  runningOf(seen).find((app) => app.id === id)?.url ?? null;

export const tabsOpenIn = (seen: Seen, id: string) => {
  const count = openOf(seen).filter(
    ({ url, leftAt }) => leftAt === null && fakeAppAt(url) === id,
  ).length;
  if (count === 0) return null;
  return count === 1 ? '1 tab open' : `${count} tabs open`;
};

export const glyphOf = (name: string) =>
  (name.replace(/^@[^/]+\//, '').at(0) ?? '?').toUpperCase();
