import { askingFor } from '@kestack/devtools-kabuki/devtools';
import type { InstanceOf } from '@kestack/kabuki/types';
import { besideName, pathIn } from '../../../shared/index.js';
import { AppWindow, type FakeAppShape } from '../shape.js';

type FakeApp = InstanceOf<typeof FakeAppShape>;

interface Seen {
  readonly props?: FakeApp['props'];
  readonly data?: {
    readonly known?: { readonly value: FakeApp['data']['known']['value'] };
    readonly preferences?: {
      readonly value: FakeApp['data']['preferences']['value'];
    };
  };
}

const PENDING = { _tag: 'Pending' } as const;

export const appWindowOf = ({ data }: Seen) =>
  AppWindow.of(data?.preferences?.value ?? PENDING);

export const appWindowLoadedOf = ({ data }: Seen) =>
  AppWindow.loaded(data?.preferences?.value ?? PENDING);

const knownOf = ({ data }: Seen) => {
  const read = data?.known?.value;
  return read === undefined || read._tag === 'Pending' ? undefined : read.value;
};

export const appOf = (seen: Seen) =>
  knownOf(seen)?.running.find(({ id }) => id === seen.props?.id);

export const keptAppOf = (seen: Seen) =>
  knownOf(seen)?.kept.find(({ id }) => id === seen.props?.id);

export const statusOf = (
  seen: Seen,
): 'finding' | 'kept' | 'gone' | 'unreachable' => {
  const read = seen.data?.known?.value;
  if (read === undefined || read._tag === 'Pending') return 'finding';
  if (keptAppOf(seen) !== undefined) return 'kept';
  return read._tag === 'Failure' ? 'unreachable' : 'gone';
};

export const shownOf = (seen: Seen) => {
  const kept = keptAppOf(seen);
  if (kept === undefined) return undefined;
  const running = appOf(seen);
  return {
    ...kept,
    url: running?.url ?? null,
    builtAt: running?.builtAt ?? null,
  };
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
