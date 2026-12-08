import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { WaitDays } from '../../../../../../server/rpc/contract/index.ts';
import { Vault } from '../../../../../../services/vault/contract/index.ts';

export const setWait = Command.make('setWait', {
  args: Schema.Struct({ account: Schema.String, waitDays: WaitDays }),
  run: ({ account, waitDays }) =>
    Effect.flatMap(Vault, (vault) => vault.setWait(account, waitDays)).pipe(
      Effect.as({ _tag: 'WaitEnded' as const, failed: null }),
      Effect.catch(() =>
        Effect.succeed({
          _tag: 'WaitEnded' as const,
          failed:
            'Couldn’t reach your vault, so the wait stays as it was. Try again.',
        }),
      ),
    ),
});
