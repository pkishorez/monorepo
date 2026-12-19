import { Effect, Layer } from 'effect';
import {
  device,
  deviceAccountsTable,
} from '@kestack/auth-toolkit/client/device';
import { Database } from '@kestack/cli-platform';
import { SQLite } from '@kestack/std-toolkit/db/sqlite';

export const accountsLayer = ({
  auth,
  version,
}: {
  readonly auth: string;
  readonly version: string;
}) =>
  Layer.unwrap(
    Effect.gen(function* () {
      const table = SQLite.bind(deviceAccountsTable, {
        database: yield* (yield* Database).open('sign-in.db'),
        mode: 'persistent',
      });
      yield* table.setup;
      return device({
        url: auth,
        app: 'connect',
        version,
        storage: table.layer,
        maxAccounts: 1,
      });
    }),
  );
