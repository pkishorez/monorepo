import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Cloud } from '../../../../../../../../services/cloud/contract/index.ts';

export const create = Command.make('create', {
  args: Schema.Struct({ account: Schema.String, name: Schema.String }),
  run: ({ account, name }) =>
    Effect.gen(function* () {
      const cloud = yield* Cloud;
      const created = yield* cloud.createToken(account, name);
      const tokens = yield* cloud.tokens(account);
      return { _tag: 'TokenCreated' as const, created, tokens };
    }).pipe(
      Effect.catch(({ reason }) =>
        Effect.succeed({ _tag: 'CreateFailed' as const, reason }),
      ),
    ),
});

export const revoke = Command.make('revoke', {
  args: Schema.Struct({ account: Schema.String, id: Schema.String }),
  run: ({ account, id }) =>
    Effect.gen(function* () {
      const cloud = yield* Cloud;
      yield* cloud.revokeToken(account, id);
      const tokens = yield* cloud.tokens(account);
      return { _tag: 'RevokeEnded' as const, id, reason: null, tokens };
    }).pipe(
      Effect.catch(({ reason }) =>
        Effect.succeed({
          _tag: 'RevokeEnded' as const,
          id,
          reason: `Couldn’t revoke it. ${reason}`,
          tokens: null,
        }),
      ),
    ),
});
