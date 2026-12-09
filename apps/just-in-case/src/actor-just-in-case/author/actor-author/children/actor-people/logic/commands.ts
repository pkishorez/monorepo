import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Vault } from '../../../../../../services/vault/contract/index.ts';
import { Reader } from './shared/index.ts';

export const share = Command.make('share', {
  args: Schema.Struct({
    reader: Reader,
    email: Schema.String,
    location: Schema.Boolean,
  }),
  run: ({ reader, email, location }) =>
    Effect.flatMap(Vault, (vault) =>
      vault.share(reader, { email, location }),
    ).pipe(
      Effect.as({ _tag: 'ShareEnded' as const, email, failed: null }),
      Effect.catchTag('VaultUnavailable', () =>
        Effect.succeed({
          _tag: 'ShareEnded' as const,
          email,
          failed: location
            ? `Couldn’t reach the vault, so ${email} can’t see you yet. Try again.`
            : `Couldn’t reach the vault, so ${email} can still see you. Try again.`,
        }),
      ),
    ),
});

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
