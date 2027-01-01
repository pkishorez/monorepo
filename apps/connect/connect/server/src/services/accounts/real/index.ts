import { Effect, Layer } from 'effect';
import { accountsLayer } from '@kestack/ai-toolkit/accounts/real';
import { Folder } from '@kestack/cli-platform';
import { loginPath } from '../../shared/index.ts';

export const nodeAccountsLayer = (folder: string) =>
  Layer.unwrap(
    Effect.gen(function* () {
      const { directory } = yield* Folder;
      const absolute = yield* Effect.orDie(directory(folder));
      const path = yield* Effect.cachedWithTTL(loginPath, '1 minute');
      return accountsLayer({ folder: absolute, path });
    }),
  );
