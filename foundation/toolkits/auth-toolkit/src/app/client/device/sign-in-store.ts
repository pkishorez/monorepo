import { Effect, type Layer, Schema } from 'effect';
import { Migrations } from '@kestack/std-toolkit/migrations';
import { StdTable, type StdTableService } from '@kestack/std-toolkit/table';
import { ESchema } from '@kestack/std-toolkit/eschema';
import { AccountSchema, type Snapshot } from '../accounts/index.js';

const Stored = ESchema.make('DeviceAccounts', {
  accounts: Schema.Array(
    Schema.Struct({ user: AccountSchema, token: Schema.String }),
  ),
  active: Schema.NullOr(Schema.String),
}).build();

export type Stored = typeof Stored.Type;

const definition = StdTable.define('auth-device-accounts')
  .primary('pk', 'sk')
  .build();

const accounts = definition
  .singleEntity(Stored)
  .default({ accounts: [], active: null });

/**
 * The Sign-in Store: where a Device keeps its Accounts and their Sign-in
 * tokens between runs.
 *
 * Set it up on a StdTable adapter (SQLite on a CLI, IDB on a phone) with
 * `deviceAccountsMigrations`, and pass the adapter's Layer as `storage`; in
 * memory unless given.
 */
export const deviceAccountsTable = StdTable.make(definition, { accounts });

/** What the adapter's `setup` needs to bring `deviceAccountsTable` up to date. */
export const deviceAccountsMigrations = Migrations.make(deviceAccountsTable);

export type SignInStorage = Layer.Layer<
  StdTableService<typeof deviceAccountsTable.meta.logicalName>
>;

export const snapshotOf = ({ accounts, active }: Stored): Snapshot => ({
  active,
  accounts: accounts.map(({ user }) => user),
});

export const makeSignInStore = Effect.gen(function* () {
  const table =
    yield* Effect.context<
      StdTableService<typeof deviceAccountsTable.meta.logicalName>
    >();
  return {
    read: deviceAccountsTable.entities.accounts.get().pipe(
      Effect.map(({ value }) => value),
      Effect.provide(table),
      Effect.orDie,
    ),
    update: (change: (current: Stored) => Stored) =>
      deviceAccountsTable.entities.accounts.getAndUpdate(change).pipe(
        Effect.map(({ value }) => value),
        Effect.provide(table),
        Effect.orDie,
      ),
  };
});
