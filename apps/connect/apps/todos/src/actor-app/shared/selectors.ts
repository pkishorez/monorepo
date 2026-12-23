import { rowsTogether, shownComputers } from '@kestack/connect-sdk/ui';
import type { InstanceOf } from '@kestack/kabuki/types';
import type { AppShape } from '../shape.ts';

type Seen = Pick<InstanceOf<typeof AppShape>, 'data' | 'state'>;

export const isBlank = (title: string) => title.trim() === '';

export const changeFailed = (
  error:
    | { readonly _tag: 'Refused'; readonly why: string }
    | { readonly _tag: 'ReplicaMutationError'; readonly message: string },
) => ({
  _tag: 'ChangeFailed' as const,
  why: error._tag === 'Refused' ? error.why : error.message,
});

export const todoRows = ({ data }: Seen) => {
  const { rows, status } = rowsTogether(data.todos.value);
  return {
    status,
    rows: [...rows].sort((left, right) =>
      left.row.createdAt.localeCompare(right.row.createdAt),
    ),
  };
};

export const showsComputers = ({ data }: Seen) =>
  shownComputers(data.computers.value).length > 1;

export const places = ({ data }: Seen) =>
  shownComputers(data.computers.value).filter(({ reachable }) => reachable);

export const placeForNew = (seen: Seen): string | null => {
  const open = places(seen);
  const [only] = open;
  if (open.length === 1 && only !== undefined) return only.computerId;
  const picked = seen.state._tag === 'Adding' ? seen.state.computerId : null;
  return open.some(({ computerId }) => computerId === picked) ? picked : null;
};

export const awayLine = ({ data }: Seen) => {
  const names = shownComputers(data.computers.value).map(({ name }) => name);
  return names.length === 0
    ? 'No Computer runs Todos'
    : `${new Intl.ListFormat('en').format(names)} can’t be reached`;
};
