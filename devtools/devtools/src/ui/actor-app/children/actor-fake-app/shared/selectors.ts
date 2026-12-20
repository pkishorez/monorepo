import { askingFor } from '@kestack/devtools-kabuki/devtools';
import type { InstanceOf } from '@kestack/kabuki/types';
import { besideName, pathIn } from '../../../shared/index.js';
import type { FakeAppShape } from '../shape.js';

type FakeApp = InstanceOf<typeof FakeAppShape>;

interface Seen {
  readonly props?: FakeApp['props'];
  readonly data?: {
    readonly known?: { readonly value: FakeApp['data']['known']['value'] };
  };
}

export const appOf = ({ data, props }: Seen) => {
  const read = data?.known?.value;
  return read === undefined || read._tag === 'Pending'
    ? undefined
    : read.value?.running.find(({ id }) => id === props?.id);
};

export const statusOf = (
  seen: Seen,
): 'finding' | 'running' | 'gone' | 'unreachable' => {
  const read = seen.data?.known?.value;
  if (read === undefined || read._tag === 'Pending') return 'finding';
  if (appOf(seen) !== undefined) return 'running';
  return read._tag === 'Failure' ? 'unreachable' : 'gone';
};

export const isStale = ({ data }: Seen) =>
  data?.known?.value._tag === 'Failure';

const SOMEWHERE = 'http://devtools';

export const embeddedOf = ({
  id,
  url,
}: {
  readonly id: string;
  readonly url: string;
}) => {
  const page = new URL(
    askingFor(new URL(url, SOMEWHERE).toString(), besideName(id), {
      embedded: true,
    }),
  );
  return URL.canParse(url) ? page.toString() : `${page.pathname}${page.search}`;
};

export const addressOf = (
  { url }: { readonly url: string },
  at: string | null,
) => pathIn(at ?? url);
