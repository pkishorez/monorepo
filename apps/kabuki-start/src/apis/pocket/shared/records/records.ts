import { Schema } from 'effect';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

export const Wallet = EntityESchema.make('Wallet', 'id', {
  userId: Schema.String,
  name: Schema.String,
  balance: Schema.Int,
}).build();

export type Wallet = typeof Wallet.Type;

const KINDS = ['deposit', 'withdrawal', 'transfer'] as const;

export const Entry = EntityESchema.make('Entry', 'id', {
  userId: Schema.String,
  walletId: Schema.String,
  amount: Schema.Int,
  note: Schema.String,
})
  .evolve(
    'v2',
    { kind: Schema.Literals(KINDS), transferId: Schema.NullOr(Schema.String) },
    (previous) => ({
      ...previous,
      kind:
        previous.amount < 0 ? ('withdrawal' as const) : ('deposit' as const),
      transferId: null,
    }),
  )
  .build();

export type Entry = typeof Entry.Type;

export const transferEntryIds = (id: string) => ({
  from: `${id}.from`,
  to: `${id}.to`,
});
