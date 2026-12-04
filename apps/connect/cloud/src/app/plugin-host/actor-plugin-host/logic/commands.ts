import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { TrustPlugin } from '../../../logic/shared/index.ts';

export const trust = Command.make('trust', {
  args: Schema.Struct({
    account: Schema.String,
    computer: Schema.String,
    plugin: Schema.String,
    trusted: Schema.Boolean,
  }),
  run: (args) => Effect.ignore(TrustPlugin(args)),
});
