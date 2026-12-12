import type { InstanceOf } from '@kestack/kabuki/types';
import type { Seen } from '../../../../logic/shared/index.ts';
import type { RowsShape } from './shape.ts';

type Data = InstanceOf<typeof RowsShape>;

const rowsOf = <A>(entry: {
  readonly status: string;
  readonly value: unknown;
}): ReadonlyArray<A> | null => {
  const value = entry.value as {
    readonly _tag: string;
    readonly value?:
      | ReadonlyArray<A & { readonly _meta?: unknown }>
      | undefined;
  };
  if (entry.status !== 'ready' || value._tag === 'Pending') return null;
  return (value.value ?? []).map((row) => {
    const { _meta, ...rest } = row;
    return rest as A;
  });
};

export const seenOf = (data: Data): Seen => {
  const bots = rowsOf<Seen['bots'][number]>(data.data.bots);
  const sessions = rowsOf<Seen['sessions'][number]>(data.data.sessions);
  const approvals = rowsOf<Seen['approvals'][number]>(data.data.approvals);
  return {
    computer: data.model.computer,
    heard: bots !== null && sessions !== null && approvals !== null,
    bots: bots ?? [],
    sessions: sessions ?? [],
    approvals: approvals ?? [],
    status: data.data.status.status === 'ready' ? data.data.status.value : null,
  };
};
