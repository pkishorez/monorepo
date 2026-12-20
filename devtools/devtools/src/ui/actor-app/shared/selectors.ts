import type { InstanceOf } from '@kestack/kabuki/types';
import type { AppShape } from '../shape.js';

type Data = InstanceOf<typeof AppShape>['data'];

interface Seen {
  readonly data?: {
    readonly open?: { readonly value: Data['open']['value'] };
    readonly known?: { readonly value: Data['known']['value'] };
  };
}

const NONE = [] as const;

export const fakeAppAt = (url: string) =>
  URL.canParse(url)
    ? (/^\/fakes\/([^/]+)\//.exec(new URL(url).pathname)?.[1] ?? null)
    : null;

export const openOf = ({ data }: Seen) => {
  const read = data?.open?.value;
  return (
    (read === undefined || read._tag === 'Pending'
      ? undefined
      : read.value?.tabs) ?? NONE
  );
};

export const aloneOf = (seen: Seen) => {
  const known = seen.data?.known?.value;
  if (known === undefined || known._tag === 'Pending')
    return openOf(seen).filter(({ url }) => fakeAppAt(url) === null);
  const running = new Set(known.value?.running.map(({ id }) => id));
  return openOf(seen).filter(({ url }) => !running.has(fakeAppAt(url) ?? ''));
};
