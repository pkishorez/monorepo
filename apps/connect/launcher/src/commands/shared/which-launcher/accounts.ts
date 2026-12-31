import { Effect, Layer } from 'effect';
import {
  device,
  deviceAccountsMigrations,
  deviceAccountsTable,
} from '@kestack/auth-toolkit/client/device';
import { Database } from '@kestack/cli-platform';
import { SQLite } from '@kestack/std-toolkit/sqlite';

export const accountsLayer = ({
  auth,
  version,
}: {
  readonly auth: string;
  readonly version: string;
}) =>
  Layer.unwrap(
    Effect.gen(function* () {
      const at = {
        database: yield* (yield* Database).open('sign-in.db'),
        tableName: 'auth-device-accounts',
      };
      yield* SQLite.setup(deviceAccountsMigrations, {
        ...at,
        mode: 'persistent',
      });
      return device({
        url: auth,
        app: 'connect',
        version,
        storage: SQLite.layer(deviceAccountsTable, at),
        maxAccounts: 1,
      });
    }),
  );
