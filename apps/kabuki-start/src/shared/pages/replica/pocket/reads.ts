import { inArray } from '@tanstack/db';
import { Schema } from 'effect';
import type { DataEntry } from '@kestack/kabuki/types';
import {
  Replica,
  type ReadResult,
  type ReplicaRead,
} from '@kestack/std-toolkit/replica';
import { Pocket } from '../../../../replicas/pocket/index.ts';

export const Wallets = Replica.read('Wallets', {
  uses: [Pocket],
  args: Schema.Struct({ account: Schema.String }),
  query:
    ({ account }) =>
    (q) =>
      q
        .from({ wallet: Pocket.at(account).wallets })
        .orderBy(({ wallet }) => wallet.id, 'asc'),
});

export const Entries = Replica.read('Entries', {
  uses: [Pocket],
  args: Schema.Struct({
    account: Schema.String,
    wallets: Schema.Array(Schema.String),
  }),
  query:
    ({ account, wallets }) =>
    (q) =>
      q
        .from({ entry: Pocket.at(account).entries })
        .where(({ entry }) => inArray(entry.walletId, [...wallets]))
        .orderBy(({ entry }) => entry.id, 'desc'),
});

export type Sync =
  | { readonly _tag: 'Reading' }
  | { readonly _tag: 'Opening' }
  | { readonly _tag: 'Absent' }
  | { readonly _tag: 'Local' }
  | { readonly _tag: 'CatchingUp' }
  | { readonly _tag: 'UpToDate' }
  | { readonly _tag: 'Failing'; readonly problem: string };

export const syncOf = (
  entry: DataEntry<ReadResult<unknown>, ReadResult<unknown>>,
  gate: boolean,
): Sync => {
  if (entry.status !== 'ready') return { _tag: 'Reading' };
  const result = entry.value;
  if (result._tag === 'Pending') return { _tag: gate ? 'Opening' : 'Absent' };
  if (result._tag === 'Failure')
    return { _tag: 'Failing', problem: result.error.message };
  if (!gate) return { _tag: 'Local' };
  return { _tag: result.stale ? 'CatchingUp' : 'UpToDate' };
};

export const rowsOf = <Row>(
  entry: DataEntry<ReadResult<Row>, ReadResult<Row>>,
): ReadonlyArray<Row> =>
  entry.value._tag === 'Pending' ? [] : (entry.value.value ?? []);

type RowOf<R> = R extends ReplicaRead<any, infer Row, any> ? Row : never;

export type WalletRow = RowOf<typeof Wallets>;
export type EntryRow = RowOf<typeof Entries>;
export type Rows<Row> = DataEntry<ReadResult<Row>, ReadResult<Row>>;
