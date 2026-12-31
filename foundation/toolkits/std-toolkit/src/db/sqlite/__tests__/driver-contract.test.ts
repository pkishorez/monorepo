import { DatabaseSync } from 'node:sqlite';
import BetterSqlite3 from 'better-sqlite3';
import { Effect } from 'effect';
import { describe, expect, it, vi } from 'vitest';
import { BunSQLite, type BunSQLiteDatabase } from '../drivers/bun/index.js';
import {
  DurableObjectSQLite,
  type DurableObjectSQLiteStorage,
} from '../drivers/durable-object/index.js';
import { NodeSQLite } from '../drivers/node/index.js';
import { BetterSQLite3 } from '../drivers/better-sqlite3/index.js';
import { SQLiteChangesMismatch } from '../shared/database/index.js';
import { inMemoryDrivers } from './drivers.js';

describe('SQLite driver contracts', () => {
  it('Node and better-sqlite3 can reuse caller-owned connections', async () => {
    const nodeDatabase = new DatabaseSync(':memory:');
    const betterDatabase = new BetterSqlite3(':memory:');
    const node = NodeSQLite.database({ database: nodeDatabase });
    const better = BetterSQLite3.database({ database: betterDatabase });

    for (const runtime of [node, better]) {
      await Effect.runPromise(
        runtime.run('CREATE TABLE things (id TEXT PRIMARY KEY)'),
      );
      await Effect.runPromise(
        runtime.run('INSERT INTO things (id) VALUES (?)', ['one']),
      );
      expect(
        await Effect.runPromise(runtime.all('SELECT id FROM things')),
      ).toEqual([{ id: 'one' }]);
    }

    nodeDatabase.close();
    betterDatabase.close();
  });

  it('Bun executes transaction statements through its native transaction', () => {
    const run = vi.fn(() => ({ changes: 1 }));
    const transactionCalls: Array<() => unknown> = [];
    const transaction: BunSQLiteDatabase['transaction'] = (body) => {
      transactionCalls.push(body);
      return body;
    };
    const database = {
      query: vi.fn(() => ({ run, all: () => [] })),
      transaction,
    } satisfies BunSQLiteDatabase;
    Effect.runSync(
      BunSQLite.database({ database }).transaction([
        {
          sql: 'INSERT INTO things VALUES (?)',
          parameters: ['one'],
          expectedChanges: 1,
        },
      ]),
    );
    expect(transactionCalls).toHaveLength(1);
    expect(run).toHaveBeenCalledWith('one');
  });

  it('Durable Object rolls back when a conditional statement changes no rows', async () => {
    const statements: string[] = [];
    let writes = 0;
    let changes = 0;
    const storage: DurableObjectSQLiteStorage = {
      sql: {
        exec: (sql) => {
          statements.push(sql);
          if (sql === 'SELECT changes() AS changes')
            return {
              toArray: () => [{ changes }],
              rowsWritten: 0,
            };
          writes++;
          changes = sql.startsWith('UPDATE') ? 0 : 1;
          return {
            toArray: () => [],
            rowsWritten: 3,
          };
        },
      },
      transactionSync: (callback) => {
        const before = writes;
        try {
          return callback();
        } catch (cause) {
          writes = before;
          throw cause;
        }
      },
    };
    const result = await Effect.runPromise(
      DurableObjectSQLite.database({ storage })
        .transaction([
          { sql: 'UPDATE things SET value = 1', expectedChanges: 1 },
        ])
        .pipe(Effect.result),
    );
    expect(result._tag).toBe('Failure');
    expect(statements).toEqual([
      'UPDATE things SET value = 1',
      'SELECT changes() AS changes',
    ]);
    expect(writes).toBe(0);
  });

  it('Durable Object reports affected rows instead of billed index writes', () => {
    const storage: DurableObjectSQLiteStorage = {
      sql: {
        exec: (sql) => ({
          toArray: () =>
            sql === 'SELECT changes() AS changes' ? [{ changes: 1 }] : [],
          rowsWritten: sql === 'SELECT changes() AS changes' ? 0 : 3,
        }),
      },
      transactionSync: (callback) => callback(),
    };

    expect(
      Effect.runSync(
        DurableObjectSQLite.database({ storage }).run('UPDATE indexed_table'),
      ),
    ).toEqual({ changes: 1 });
  });
});

describe.each(inMemoryDrivers)('a transaction on %s', (_, makeDriver) => {
  const makeThings = async () => {
    const driver = makeDriver();
    await Effect.runPromise(
      driver.run('CREATE TABLE things (id INTEGER PRIMARY KEY)'),
    );
    return driver;
  };

  it.each([0, 1, 2])(
    'rolls back every write and reports failing index %i when it changes the wrong number of rows',
    async (index) => {
      const driver = await makeThings();
      const cause = await Effect.runPromise(
        Effect.flip(
          driver.transaction(
            [0, 1, 2].map((position) =>
              position === index
                ? {
                    sql: 'UPDATE things SET id = id WHERE id = 99',
                    expectedChanges: 1,
                  }
                : {
                    sql: 'INSERT INTO things VALUES (?)',
                    parameters: [position],
                    expectedChanges: 1,
                  },
            ),
          ),
        ),
      );
      expect(cause).toBeInstanceOf(SQLiteChangesMismatch);
      expect(cause).toMatchObject({ index });
      expect(
        await Effect.runPromise(driver.all('SELECT * FROM things')),
      ).toEqual([]);
    },
  );

  it('keeps an ordinary SQL failure as it is and rolls back earlier writes', async () => {
    const driver = await makeThings();
    const cause = await Effect.runPromise(
      Effect.flip(
        driver.transaction([
          { sql: 'INSERT INTO things VALUES (1)', expectedChanges: 1 },
          { sql: 'INSERT INTO things VALUES (1)' },
        ]),
      ),
    );
    expect(cause).toBeInstanceOf(Error);
    expect(cause).not.toBeInstanceOf(SQLiteChangesMismatch);
    expect(await Effect.runPromise(driver.all('SELECT * FROM things'))).toEqual(
      [],
    );
  });

  it('commits every write, and an empty batch changes nothing', async () => {
    const driver = await makeThings();
    await Effect.runPromise(driver.transaction([]));
    await Effect.runPromise(
      driver.transaction([
        { sql: 'UPDATE things SET id = id', expectedChanges: 0 },
        { sql: 'INSERT INTO things VALUES (1)', expectedChanges: 1 },
        { sql: 'INSERT INTO things VALUES (2)' },
        { sql: 'UPDATE things SET id = id', expectedChanges: 2 },
      ]),
    );
    expect(
      await Effect.runPromise(driver.all('SELECT * FROM things ORDER BY id')),
    ).toEqual([{ id: 1 }, { id: 2 }]);
  });
});
