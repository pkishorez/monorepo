import { cpSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NodeServices } from '@effect/platform-node';
import {
  MigrationError,
  readDrizzleDirRecords,
  runMigrations,
  type SqlExecutor,
} from '@alchemy.run/sql/Migrations';
import Database from 'better-sqlite3';
import { readMigrationFiles } from 'drizzle-orm/migrator';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { Effect } from 'effect';
import { describe, expect, it, vi } from 'vitest';
import { d1Database } from '../d1-resource.js';
import { AUTH_MIGRATIONS_TABLE, authMigrationsDir } from '../migrations.js';

const { databaseResource } = vi.hoisted(() => ({ databaseResource: vi.fn() }));
vi.mock('@alchemy.run/cloudflare', () => ({
  D1: { Database: databaseResource },
}));

const executorOver = (sqlite: Database.Database) => {
  const batch = vi.fn((statements: ReadonlyArray<string>) =>
    Effect.try({
      try: () =>
        sqlite.transaction(() => {
          for (const statement of statements) sqlite.exec(statement);
        })(),
      catch: (cause) =>
        new MigrationError({ message: 'SQLite batch failed', cause }),
    }),
  );
  const executor: SqlExecutor = {
    dialect: 'sqlite',
    query: (sql, params = []) =>
      Effect.try({
        try: () =>
          sqlite.prepare(sql).all(...params) as Record<string, unknown>[],
        catch: (cause) =>
          new MigrationError({ message: 'SQLite query failed', cause }),
      }),
    batch,
  };
  return { batch, executor };
};

const deploy = (executor: SqlExecutor, dir = authMigrationsDir) =>
  Effect.runPromise(
    runMigrations({
      input: { dir, table: AUTH_MIGRATIONS_TABLE },
      stamped: {},
      withExecutor: (apply) => apply(executor),
    }).pipe(Effect.provide(NodeServices.layer)),
  );

const schemaOf = (sqlite: Database.Database) =>
  sqlite
    .prepare(
      `select type, name, sql from sqlite_master
       where tbl_name not in ('${AUTH_MIGRATIONS_TABLE}', '__drizzle_migrations')
       order by type, name`,
    )
    .all() as { type: string; name: string }[];

describe('auth migrations', () => {
  it('wires the D1 resource to shared Drizzle v1 migrations', () => {
    d1Database('auth-db', { name: 'auth' });
    expect(databaseResource).toHaveBeenCalledWith('auth-db', {
      name: 'auth',
      migrations: { dir: authMigrationsDir, table: AUTH_MIGRATIONS_TABLE },
    });
  });

  it('applies the same schema through Alchemy and skips it on rerun', async () => {
    const sqlite = new Database(':memory:');
    const drizzleSqlite = new Database(':memory:');
    const { batch, executor } = executorOver(sqlite);

    try {
      const records = await Effect.runPromise(
        readDrizzleDirRecords(authMigrationsDir).pipe(
          Effect.provide(NodeServices.layer),
        ),
      );
      const drizzleRecords = readMigrationFiles({
        migrationsFolder: authMigrationsDir,
      });
      expect(records.length).toBeGreaterThan(0);
      expect(records.map(({ hash }) => hash)).toEqual(
        drizzleRecords.map(({ hash }) => hash),
      );

      await deploy(executor);
      migrate(drizzle({ client: drizzleSqlite }), {
        migrationsFolder: authMigrationsDir,
      });
      expect(schemaOf(sqlite)).toEqual(schemaOf(drizzleSqlite));
      const history = sqlite
        .prepare(`select * from ${AUTH_MIGRATIONS_TABLE}`)
        .all();
      expect(history).toHaveLength(records.length);
      batch.mockClear();

      await deploy(executor);
      expect(batch).not.toHaveBeenCalled();
      expect(
        sqlite.prepare(`select * from ${AUTH_MIGRATIONS_TABLE}`).all(),
      ).toEqual(history);
    } finally {
      sqlite.close();
      drizzleSqlite.close();
    }
  });

  it('upgrade a database that already holds people, keeping every row', async () => {
    const sqlite = new Database(':memory:');
    const fresh = new Database(':memory:');
    const { executor } = executorOver(sqlite);
    const names = readdirSync(authMigrationsDir).sort();
    const partial = mkdtempSync(join(tmpdir(), 'auth-migrations-'));
    const deployFirst = (count: number) => {
      for (const name of names.slice(0, count))
        cpSync(join(authMigrationsDir, name), join(partial, name), {
          recursive: true,
        });
      return deploy(executor, partial);
    };
    const insert = (table: string, row: Record<string, unknown>) => {
      const columns = Object.keys(row);
      sqlite
        .prepare(
          `insert into ${table} (${columns.join(', ')})
           values (${columns.map(() => '?').join(', ')})`,
        )
        .run(...Object.values(row));
    };
    const rowsOf = (table: string) =>
      sqlite.prepare(`select * from ${table} order by id`).all();

    const users = ['ada', 'bob'].map((id) => ({
      id,
      name: id,
      email: `${id}@example.com`,
      email_verified: 1,
      image: null,
      created_at: 1,
      updated_at: 2,
      role: id === 'ada' ? 'admin' : null,
      banned: 0,
      ban_reason: null,
      ban_expires: null,
    }));
    const sessions = users.map(({ id }) => ({
      id: `${id}-session`,
      expires_at: 9,
      token: `${id}-token`,
      created_at: 1,
      updated_at: 2,
      ip_address: null,
      user_agent: 'acme-cli/1.0 (laptop)',
      user_id: id,
      impersonated_by: null,
    }));
    const accounts = users.map(({ id }) => ({
      id: `${id}-account`,
      account_id: `google-${id}`,
      provider_id: 'google',
      user_id: id,
      access_token: `${id}-access`,
      refresh_token: null,
      id_token: null,
      access_token_expires_at: null,
      refresh_token_expires_at: null,
      scope: 'openid',
      password: null,
      created_at: 1,
      updated_at: 2,
    }));
    const deviceCode = {
      id: 'code',
      device_code: 'device',
      user_code: 'ABCD1234',
      user_id: 'ada',
      expires_at: 9,
      status: 'pending',
      last_polled_at: null,
      polling_interval: 5,
      client_id: 'acme-cli',
      scope: null,
    };
    const client = { id: 'client', client_id: 'notes', redirect_uris: '[]' };
    const refresh = {
      id: 'refresh',
      token: 'refresh-token',
      client_id: 'notes',
      session_id: 'ada-session',
      user_id: 'ada',
      scopes: '["openid"]',
    };

    try {
      expect(sqlite.pragma('foreign_keys', { simple: true })).toBe(1);
      await deployFirst(1);
      for (const user of users) insert('user', user);
      for (const session of sessions) insert('session', session);
      for (const account of accounts)
        insert('account', {
          ...account,
          issuer: 'https://accounts.google.com',
        });

      await deployFirst(2);
      insert('device_code', {
        ...deviceCode,
        resources: '[]',
        oauth_client_id: 'notes',
      });
      insert('oauth_client', client);
      insert('oauth_refresh_token', refresh);

      await deploy(executor);
      expect(rowsOf('user')).toEqual(users);
      expect(rowsOf('session')).toEqual(
        sessions.map((session) => ({ ...session, app: null })),
      );
      expect(rowsOf('account')).toEqual(accounts);
      expect(rowsOf('device_code')).toEqual([deviceCode]);
      expect(rowsOf('oauth_client')).toMatchObject([client]);
      expect(rowsOf('oauth_refresh_token')).toMatchObject([refresh]);
      expect(sqlite.pragma('foreign_key_check')).toEqual([]);

      await deploy(executorOver(fresh).executor);
      expect(schemaOf(sqlite)).toEqual(schemaOf(fresh));
    } finally {
      sqlite.close();
      fresh.close();
      rmSync(partial, { recursive: true, force: true });
    }
  });
});
