import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Copies } from '../../services/copies/contract/index.ts';
import { Network } from '../../services/network/contract/index.ts';

export const retry = Command.make('retry', {
  args: Schema.Struct({}),
  run: () => Effect.flatMap(Network, (network) => network.retry),
});

export const forget = Command.make('forget', {
  args: Schema.Struct({ accounts: Schema.Array(Schema.String) }),
  run: ({ accounts }) =>
    Effect.flatMap(Copies, ({ forget: one }) =>
      Effect.forEach(accounts, one, { discard: true }),
    ),
});
