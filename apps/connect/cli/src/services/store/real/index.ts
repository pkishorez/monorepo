import { randomUUID } from 'node:crypto';
import { chmodSync, closeSync, existsSync, openSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { Effect, Layer } from 'effect';
import { deviceAccountsTable } from '@kestack/auth-toolkit/client/device';
import { SQLite } from '@kestack/std-toolkit/db/sqlite';
import { makeNodeSQLite } from '@kestack/std-toolkit/db/sqlite/node';
import {
  ConnectionOfAnotherCloud,
  ConnectionOwnedByAnother,
  type KeptConnection,
  type ForcedChange,
  Store,
  StoreFailed,
} from '../contract/index.js';
import { backUp } from './backup.js';
import { keConnectTable } from './table.js';

const forcedAfter = (
  plugins: ReadonlyArray<string>,
  { add, remove }: ForcedChange,
) => [
  ...plugins.filter((each) => !remove.includes(each) && !add.includes(each)),
  ...add,
];

export { backupName } from './backup.js';
export { keConnectTable } from './table.js';

const BUSY_TIMEOUT = 5_000;

const FORCE_RETRIES = 10;

const whyOf = (cause: unknown) =>
  cause instanceof Error && cause.message !== ''
    ? cause.message
    : typeof cause === 'object' &&
        cause !== null &&
        'reason' in cause &&
        typeof cause.reason === 'object' &&
        cause.reason !== null &&
        '_tag' in cause.reason
      ? String(cause.reason._tag)
      : String(cause);

const failed = (what: string) => (cause: unknown) =>
  new StoreFailed({ message: `${what}: ${whyOf(cause)}` });

const ownFile = (db: string) =>
  Effect.try({
    try: () => {
      if (!existsSync(db)) closeSync(openSync(db, 'a', 0o600));
      chmodSync(db, 0o600);
    },
    catch: failed(`${db} cannot be made`),
  });

const open = (options: StoreOptions) =>
  Effect.gen(function* () {
    const backup = yield* Effect.try({
      try: () => backUp(options.db, options.backups, options.version),
      catch: failed(`${options.db} cannot be backed up`),
    });
    if (backup !== null)
      yield* Effect.log(`Backed up ke-connect.db to ${backup}`);
    yield* ownFile(options.db);
    const file = yield* Effect.acquireRelease(
      Effect.sync(
        () => new DatabaseSync(options.db, { timeout: BUSY_TIMEOUT }),
      ),
      (opened) => Effect.sync(() => opened.close()),
    );
    const database = makeNodeSQLite({ database: file });
    const keConnect = SQLite.bind(keConnectTable, {
      database,
      mode: 'persistent',
    });
    const signIns = SQLite.bind(deviceAccountsTable, {
      database,
      mode: 'disposable',
    });
    yield* keConnect.setup.pipe(
      Effect.mapError(failed(`${options.db} cannot be opened`)),
    );
    yield* signIns.setup.pipe(
      Effect.mapError(failed(`${options.db} cannot keep a Sign-in`)),
    );
    return { table: keConnect.layer, signInTable: signIns.layer };
  });

const shortHost = (name: string, host: string, short: string) =>
  host === short ? name : name.replaceAll(host, short);

export const layer = (
  options: StoreOptions & { readonly host: string; readonly shortHost: string },
) =>
  Layer.effect(
    Store,
    Effect.map(open(options), ({ table, signInTable }) => {
      const kept = keConnectTable.entities.connection.get().pipe(
        Effect.map(({ value }) => value.connection),
        Effect.provide(table),
        Effect.mapError(failed('The Connection cannot be read')),
      );
      const keep = (value: KeptConnection | null) =>
        keConnectTable.entities.connection
          .set({ connection: value })
          .pipe(
            Effect.provide(table),
            Effect.asVoid,
            Effect.mapError(failed('The Connection cannot be kept')),
          );
      const forced = keConnectTable.entities.forced.get().pipe(
        Effect.map(({ value }) => value.plugins),
        Effect.provide(table),
        Effect.mapError(failed('The forced updates cannot be read')),
      );
      const keepForced = (change: ForcedChange) =>
        keConnectTable.entities.forced
          .getAndUpdate(
            ({ plugins }) => ({ plugins: forcedAfter(plugins, change) }),
            { retries: FORCE_RETRIES },
          )
          .pipe(
            Effect.provide(table),
            Effect.asVoid,
            Effect.mapError(failed('The forced updates cannot be kept')),
          );
      const force = (plugin: string) =>
        keConnectTable.entities.forced
          .getAndUpdate(
            ({ plugins }) => ({
              plugins: [...plugins.filter((each) => each !== plugin), plugin],
            }),
            { retries: FORCE_RETRIES },
          )
          .pipe(
            Effect.provide(table),
            Effect.asVoid,
            Effect.mapError(failed('The forced updates cannot be kept')),
          );
      const single = <A>(
        what: string,
        read: Effect.Effect<A, unknown, never>,
      ) => Effect.mapError(read, failed(what));
      return Store.of({
        agentsOn: single(
          'The Agents turned on cannot be read',
          keConnectTable.entities.agentsOn.get().pipe(
            Effect.map(({ value }) => value.providers),
            Effect.provide(table),
          ),
        ),
        keepAgentsOn: (providers) =>
          single(
            'The Agents turned on cannot be kept',
            keConnectTable.entities.agentsOn
              .set({ providers: [...providers] })
              .pipe(Effect.provide(table), Effect.asVoid),
          ),
        models: single(
          'The Models list cannot be read',
          keConnectTable.entities.models.get().pipe(
            Effect.map(({ value }) => value.models),
            Effect.provide(table),
          ),
        ),
        keepModels: (models) =>
          single(
            'The Models list cannot be kept',
            keConnectTable.entities.models
              .set({ models: models.map((model) => ({ ...model })) })
              .pipe(Effect.provide(table), Effect.asVoid),
          ),
        connection: kept,
        claim: ({ owner, cloud, name, startedAt }) =>
          Effect.gen(function* () {
            const found = yield* kept;
            if (found !== null && found.cloud !== cloud)
              return yield* new ConnectionOfAnotherCloud({
                cloud: found.cloud,
                asked: cloud,
              });
            if (found !== null && found.owner.id !== owner.id)
              return yield* new ConnectionOwnedByAnother({
                owner: found.owner.email,
                user: owner.email,
              });
            const claimed: KeptConnection =
              found === null
                ? {
                    id: randomUUID(),
                    name: name.slice(0, 64),
                    owner,
                    cloud,
                    startedAt,
                  }
                : {
                    ...found,
                    name: shortHost(
                      found.name,
                      options.host,
                      options.shortHost,
                    ).slice(0, 64),
                    startedAt,
                  };
            yield* keep(claimed);
            return { id: claimed.id, name: claimed.name };
          }),
        forget: keep(null),
        authWorker: (cloud) =>
          keConnectTable.entities.authWorker.get().pipe(
            Effect.map(({ value }) =>
              value.authWorker?.cloud === cloud ? value.authWorker : null,
            ),
            Effect.provide(table),
            Effect.mapError(failed('The Auth Worker cannot be read')),
          ),
        keepAuthWorker: (worker) =>
          keConnectTable.entities.authWorker
            .set({ authWorker: worker })
            .pipe(
              Effect.provide(table),
              Effect.asVoid,
              Effect.mapError(failed('The Auth Worker cannot be kept')),
            ),
        forced,
        force,
        keepForced,
        signInTable,
      });
    }),
  );

export const readConnection = (db: string) =>
  existsSync(db)
    ? Effect.scoped(
        Effect.gen(function* () {
          const file = yield* Effect.acquireRelease(
            Effect.try({
              try: () =>
                new DatabaseSync(db, { readOnly: true, timeout: BUSY_TIMEOUT }),
              catch: failed(`${db} cannot be read`),
            }),
            (opened) => Effect.sync(() => opened.close()),
          );
          const table = SQLite.bind(keConnectTable, {
            database: makeNodeSQLite({ database: file }),
            mode: 'persistent',
          }).layer;
          return yield* keConnectTable.entities.connection.get().pipe(
            Effect.map(({ value }) => value.connection),
            Effect.provide(table),
            Effect.mapError(failed(`${db} cannot be read`)),
          );
        }),
      )
    : Effect.succeed(null);

export interface StoreOptions {
  readonly db: string;
  readonly backups: string;
  readonly version: string;
}
