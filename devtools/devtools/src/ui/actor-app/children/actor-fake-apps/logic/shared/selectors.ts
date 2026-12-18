import type { InstanceOf } from '@kestack/kabuki/types';
import type { FakeAppsShape } from './shape.js';

type FakeApps = InstanceOf<typeof FakeAppsShape>;
type Read = FakeApps['data']['running']['value'];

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

export const unstoppedOf = (
  seen: Seen & { readonly model: FakeApps['model'] },
) => {
  const { unstopped } = seen.model;
  const app = runningOf(seen).find(
    ({ folder }) => folder === unstopped?.folder,
  );
  return unstopped === null || app === undefined
    ? null
    : { ...unstopped, name: app.name };
};
