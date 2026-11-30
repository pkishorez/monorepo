import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Network } from '../../services/network/contract/index.ts';

export const retry = Command.make('retry', {
  args: Schema.Struct({}),
  run: () => Effect.flatMap(Network, (network) => network.retry),
});
