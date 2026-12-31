import { Config, Effect, Layer } from 'effect';
import {
  device,
  deviceAccountsMigrations,
  deviceAccountsTable,
} from '@kestack/auth-toolkit/client/device';
import { Database } from '@kestack/cli-platform';
import { CliPlatform } from '@kestack/cli-platform/node';
import { SQLite } from '@kestack/std-toolkit/sqlite';
import manifest from '../package.json' with { type: 'json' };
import { todosClientLayer } from '../todos/client/index.ts';

const accountsLayer = Layer.unwrap(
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
      url: yield* Config.String('AUTH_URL'),
      app: 'todos-cli',
      version: manifest.version,
      storage: SQLite.layer(deviceAccountsTable, at),
      maxAccounts: 1,
    });
  }),
);

export const services = Layer.unwrap(
  Effect.map(Config.String('TODOS_URL'), todosClientLayer),
).pipe(
  Layer.provideMerge(accountsLayer),
  Layer.provide(CliPlatform.layer({ app: 'samples-todos' })),
);
