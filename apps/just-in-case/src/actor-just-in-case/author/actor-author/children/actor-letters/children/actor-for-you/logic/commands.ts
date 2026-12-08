import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Vault } from '../../../../../../../../services/vault/contract/index.ts';
import { Reader } from './shared/index.ts';

export const answer = Command.make('answer', {
  args: Schema.Struct({
    reader: Reader,
    from: Schema.String,
    accept: Schema.Boolean,
  }),
  run: ({ reader, from, accept }) =>
    Effect.flatMap(Vault, (vault) =>
      vault.answer(reader, { from, accept }),
    ).pipe(
      Effect.as({ _tag: 'AnswerEnded' as const, from, failed: null }),
      Effect.catchTag('VaultUnavailable', () =>
        Effect.succeed({
          _tag: 'AnswerEnded' as const,
          from,
          failed:
            'Couldn’t reach the vault, so that invite is still waiting. Try again.',
        }),
      ),
    ),
});
