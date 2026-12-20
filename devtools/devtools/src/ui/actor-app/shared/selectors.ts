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

const BESIDE = 'beside-';

export const besideName = (id: string) => `${BESIDE}${id}`;

export const openOf = ({ data }: Seen) => {
  const read = data?.open?.value;
  return (
    (read === undefined || read._tag === 'Pending'
      ? undefined
      : read.value?.tabs) ?? NONE
  ).filter(({ name }) => !name.startsWith(BESIDE));
};

export const pathIn = (url: string) =>
  URL.canParse(url) ? new URL(url).pathname : url;

export const glyphOf = (name: string) =>
  (name.replace(/^@[^/]+\//, '').at(0) ?? '?').toUpperCase();

export const projectsIn = ({ data }: Seen) => {
  const read = data?.known?.value;
  return (
    (read === undefined || read._tag === 'Pending' ? undefined : read.value)
      ?.projects ?? NONE
  );
};

export const projectOf = (seen: Seen, id: string) =>
  projectsIn(seen).find((project) => project.id === id);
