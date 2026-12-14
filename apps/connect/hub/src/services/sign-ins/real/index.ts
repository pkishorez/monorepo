import { Effect, Layer } from 'effect';
import { deviceAccountsTable } from '@kestack/auth-toolkit/client/device';
import type { StdTableService } from '@kestack/std-toolkit/db';
import { Place } from '../../place/contract/index.ts';
import { SignIns } from '../contract/index.ts';

type Table = StdTableService<typeof deviceAccountsTable.meta.logicalName>;

export const signInsLayer = Layer.effect(
  SignIns,
  Effect.gen(function* () {
    const { phone } = yield* Place;
    if (phone === null)
      return SignIns.of({ bearer: () => Effect.succeed(null) });
    const context = yield* Effect.context<Table>();
    return SignIns.of({
      bearer: (account) =>
        deviceAccountsTable.entities.accounts.get().pipe(
          Effect.map(
            ({ value }) =>
              value.accounts.find(({ user }) => user.id === account)?.token ??
              null,
          ),
          Effect.provideContext(context),
          Effect.orElseSucceed(() => null),
        ),
    });
  }),
);
