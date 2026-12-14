import { chmodSync, closeSync, existsSync, openSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { Effect, Layer, Redacted, Semaphore } from 'effect';
import { SQLite } from '@kestack/std-toolkit/db/sqlite';
import { makeNodeSQLite } from '@kestack/std-toolkit/db/sqlite/node';
import type { KeyInfo } from '@kestack/connect-plugin-contract/shared';
import { Secrets, SecretsFailed } from '../contract/index.js';
import { secretsTable } from './table.js';

export { secretsTable } from './table.js';

const BUSY_TIMEOUT = 5_000;

const failed = (what: string) => (cause: unknown) =>
  new SecretsFailed({
    message: `${what}: ${cause instanceof Error ? cause.message : String(cause)}`,
  });

const ownFile = (db: string) =>
  Effect.try({
    try: () => {
      if (!existsSync(db)) closeSync(openSync(db, 'a', 0o600));
      chmodSync(db, 0o600);
    },
    catch: failed(`${db} cannot be made`),
  });

const isReason =
  (tag: string) =>
  (error: unknown): boolean =>
    typeof error === 'object' &&
    error !== null &&
    'reason' in error &&
    typeof error.reason === 'object' &&
    error.reason !== null &&
    '_tag' in error.reason &&
    error.reason._tag === tag;

export const last4Of = (value: string) => value.slice(-4);

const infoOf = (row: {
  readonly name: string;
  readonly last4: string;
  readonly checked: KeyInfo['checked'];
  readonly setAt: number;
}): KeyInfo => ({
  name: row.name,
  last4: row.last4,
  checked: row.checked,
  setAt: row.setAt,
});

export const layer = (options: SecretsOptions) =>
  Layer.effect(
    Secrets,
    Effect.gen(function* () {
      yield* ownFile(options.db);
      const file = yield* Effect.acquireRelease(
        Effect.sync(
          () => new DatabaseSync(options.db, { timeout: BUSY_TIMEOUT }),
        ),
        (opened) => Effect.sync(() => opened.close()),
      );
      const bound = SQLite.bind(secretsTable, {
        database: makeNodeSQLite({ database: file }),
        mode: 'persistent',
      });
      yield* bound.setup.pipe(
        Effect.mapError(failed(`${options.db} cannot be opened`)),
      );
      const table = bound.layer;
      const oneWrite = Semaphore.withPermits(yield* Semaphore.make(1), 1);
      const rows = secretsTable.entities.secrets;
      const now = options.now ?? Date.now;
      const found = (name: string) =>
        rows
          .get({ name })
          .pipe(
            Effect.map((row) =>
              row === null || row.meta._d === true ? null : row.value,
            ),
          );
      return Secrets.of({
        get: (name) =>
          found(name).pipe(
            Effect.map((row) =>
              row === null ? null : Redacted.make(row.value),
            ),
            Effect.provide(table),
            Effect.mapError(failed(`The ${name} key cannot be read`)),
          ),
        set: (name, value) =>
          Effect.gen(function* () {
            const given = Redacted.value(value);
            const row = {
              name,
              value: given,
              last4: last4Of(given),
              checked: 'unchecked' as const,
              setAt: now(),
            };
            const { name: _, ...rest } = row;
            const replaced = rows
              .getAndUpdate({ name }, rest)
              .pipe(
                Effect.flatMap((kept) =>
                  kept.meta._d === true
                    ? Effect.asVoid(rows.restore({ name }))
                    : Effect.void,
                ),
              );
            yield* rows.insert(row).pipe(
              Effect.asVoid,
              Effect.catchIf(isReason('ItemAlreadyExists'), () =>
                replaced.pipe(
                  Effect.catchIf(isReason('NoItemToUpdate'), () =>
                    Effect.asVoid(rows.insert(row)),
                  ),
                ),
              ),
            );
            return infoOf(row);
          }).pipe(
            oneWrite,
            Effect.provide(table),
            Effect.mapError(failed(`The ${name} key cannot be kept`)),
          ),
        remove: (name) =>
          rows.getAndUpdate({ name }, { value: '', last4: '' }).pipe(
            Effect.andThen(
              rows.danger.hardDelete({ name }, 'I KNOW WHAT I AM DOING'),
            ),
            Effect.asVoid,
            Effect.catchIf(isReason('NoItemToUpdate'), () => Effect.void),
            oneWrite,
            Effect.provide(table),
            Effect.mapError(failed(`The ${name} key cannot be removed`)),
          ),
        list: Effect.gen(function* () {
          const kept: Array<KeyInfo> = [];
          type Page = Effect.Success<ReturnType<typeof rows.query>>;
          let after: Page['items'][number] | undefined;
          while (true) {
            const page: Page = yield* rows.query(
              'primary',
              { pk: {}, '>=': null },
              after === undefined ? {} : { after },
            );
            for (const row of page.items)
              if (row.meta._d !== true) kept.push(infoOf(row.value));
            after = page.items.at(-1);
            if (!page.hasMore || after === undefined) break;
          }
          return kept.sort((a, b) => a.name.localeCompare(b.name));
        }).pipe(
          Effect.provide(table),
          Effect.mapError(failed('The keys cannot be listed')),
        ),
      });
    }),
  );

export interface SecretsOptions {
  readonly db: string;
  readonly now?: () => number;
}
