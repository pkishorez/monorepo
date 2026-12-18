import type { InstanceOf } from '@kestack/kabuki/types';
import type { FakeAppsShape } from './shape.js';

type Read = InstanceOf<typeof FakeAppsShape>['data']['running']['value'];

interface Seen {
  readonly data?: { readonly running?: { readonly value: Read } };
}

const NONE = [] as const;

export const readOf = ({ data }: Seen): Read =>
  data?.running?.value ?? { _tag: 'Pending' };

export const runningOf = (seen: Seen) => {
  const read = readOf(seen);
  return (read._tag === 'Pending' ? undefined : read.value?.apps) ?? NONE;
};
