import { Effect, type Layer, Schema } from 'effect';
import { Migrations } from '@kestack/std-toolkit/migrations';
import { StdTable, type StdTableService } from '@kestack/std-toolkit/table';
import { ESchema } from '@kestack/std-toolkit/eschema';
import { AccountSchema, type Snapshot } from '../accounts/index.js';

const KnownAccounts = ESchema.make('BrowserAccounts', {
  active: Schema.NullOr(Schema.String),
  accounts: Schema.Array(AccountSchema),
}).build();

const definition = StdTable.define('auth-browser-accounts')
  .primary('pk', 'sk')
  .build();

const accounts = definition
  .singleEntity(KnownAccounts)
  .default({ active: null, accounts: [] });

/**
 * Where a Browser remembers the Accounts last signed in, without tokens.
 *
 * Set it up on a StdTable adapter (IDB keeps them across reloads) with
 * `browserAccountsMigrations`, and pass the adapter's Layer as `cache`.
 */
export const browserAccountsTable = StdTable.make(definition, { accounts });

/** What the adapter's `setup` needs to bring `browserAccountsTable` up to date. */
export const browserAccountsMigrations = Migrations.make(browserAccountsTable);

export type CacheStorage = Layer.Layer<
  StdTableService<typeof browserAccountsTable.meta.logicalName>
>;

/**
 * The Accounts the `cache` remembers as last signed in, without tokens, in
 * sign-in order: none when it remembers none or cannot be read.
 *
 * For an app that shows them before the first check answers, as `Checking {
 * last }` names only the Active Account.
 */
export const rememberedAccounts: Effect.Effect<
  Snapshot['accounts'],
  never,
  StdTableService<typeof browserAccountsTable.meta.logicalName>
> = browserAccountsTable.entities.accounts.get().pipe(
  Effect.map(({ value }) => value.accounts),
  Effect.catchCause(() => Effect.succeed([])),
);

/**
 * The Snapshot last signed in, null when none is remembered, and keeping a new
 * one: one signed in, or one signed out to forget it.
 *
 * A cache that fails is a cache that missed, and says so as a warning.
 */
export const makeCache = Effect.gen(function* () {
  const table =
    yield* Effect.context<
      StdTableService<typeof browserAccountsTable.meta.logicalName>
    >();
  return {
    last: browserAccountsTable.entities.accounts.get().pipe(
      Effect.map(({ value }): Snapshot | null =>
        value.accounts.some(({ id }) => id === value.active) ? value : null,
      ),
      Effect.provide(table),
      Effect.catch((error) =>
        Effect.logWarning(
          'auth-toolkit: the Accounts last signed in could not be read',
          error,
        ).pipe(Effect.as(null)),
      ),
    ),
    keep: (snapshot: Snapshot) =>
      browserAccountsTable.entities.accounts.set(snapshot).pipe(
        Effect.provide(table),
        Effect.catch((error) =>
          Effect.logWarning(
            'auth-toolkit: the Accounts last signed in could not be kept',
            error,
          ),
        ),
      ),
  };
});
