import { Migrations } from '../../migrations/index.js';
import { Context, Effect, Layer } from 'effect';
import { describe, expect, it } from 'vitest';
import { SQLiteChangesMismatch } from '../shared/database/index.js';
import { OpfsSQLite } from '../drivers/opfs/index.js';
import type { LevelOf } from '../../shared/tree/index.js';
import type { SQLiteDriver } from '../shared/database/index.js';
import { SQLite } from '../index.js';
import {
  conformanceTable,
  runStorageConformance,
} from '../../std-table/__tests__/conformance/index.js';
import { testOrigin as origin } from '../drivers/opfs/testing.js';
import { filesIn, keptFor } from '../drivers/opfs/names.js';

const run = <A>(effect: Effect.Effect<A, unknown>) => Effect.runPromise(effect);

runStorageConformance({
  name: 'SQLite OPFS pool',
  makeLayer: () => {
    const database = origin().open().pool.driver('conformance');
    const layer = SQLite.layer(conformanceTable, {
      database,
      tableName: 'portable-conformance',
    });
    const setup = SQLite.setup(Migrations.make(conformanceTable), {
      mode: 'persistent',
      database,
      tableName: 'portable-conformance',
    });
    return Layer.unwrap(setup.pipe(Effect.as(layer)));
  },
});

const things = async (driver: SQLiteDriver) =>
  (await run(driver.all('SELECT id FROM things ORDER BY id'))).map(
    (row) => row['id'],
  );

describe('an OPFS pool shared by the pages of an origin', () => {
  it('answers a page that does not lead through the page that does', async () => {
    const pages = origin();
    const first = pages.open();
    const second = pages.open();
    await run(first.pool.driver('a').run('CREATE TABLE things (id TEXT)'));
    await run(
      second.pool.driver('a').run('INSERT INTO things VALUES (?)', ['one']),
    );
    expect(first.leads()).toBe(true);
    expect(await things(first.pool.driver('a'))).toEqual(['one']);
    expect(await things(second.pool.driver('a'))).toEqual(['one']);
  });

  it('goes on through the next page once the leading page closes', async () => {
    const pages = origin();
    const first = pages.open();
    const second = pages.open();
    await run(first.pool.driver('a').run('CREATE TABLE things (id TEXT)'));
    await run(
      second.pool.driver('a').run('INSERT INTO things VALUES (?)', ['one']),
    );
    first.close();
    await run(
      second.pool.driver('a').run('INSERT INTO things VALUES (?)', ['two']),
    );
    expect(second.leads()).toBe(true);
    expect(await things(second.pool.driver('a'))).toEqual(['one', 'two']);
  });

  it('asks again what the closed page never answered', async () => {
    const pages = origin();
    const first = pages.open();
    const second = pages.open();
    await run(first.pool.driver('a').run('CREATE TABLE things (id TEXT)'));
    await run(second.pool.files);
    const asked = run(second.pool.driver('a').all('SELECT id FROM things'));
    first.close();
    expect(await asked).toEqual([]);
  });

  it('hands the lead to a page on screen when the leading page leaves it, and leads again once back', async () => {
    const pages = origin();
    const first = pages.open();
    const second = pages.open();
    await run(first.pool.driver('a').run('CREATE TABLE things (id TEXT)'));
    expect(first.leads()).toBe(true);
    first.hide();
    await run(
      second.pool.driver('a').run('INSERT INTO things VALUES (?)', ['one']),
    );
    expect(second.leads()).toBe(true);
    expect(await things(first.pool.driver('a'))).toEqual(['one']);
    second.hide();
    first.show();
    await run(
      first.pool.driver('a').run('INSERT INTO things VALUES (?)', ['two']),
    );
    expect(first.leads()).toBe(true);
    expect(await things(second.pool.driver('a'))).toEqual(['one', 'two']);
  });

  it('never leads while hidden: a hidden page’s asks wait until a page is on screen', async () => {
    const pages = origin();
    const page = pages.open();
    page.hide();
    let answered = false;
    const asked = run(page.pool.files).then((files) => {
      answered = true;
      return files;
    });
    await new Promise((later) => setTimeout(later, 20));
    expect(answered).toBe(false);
    expect(page.leads()).toBe(false);
    page.show();
    expect(await asked).toEqual([]);
    expect(page.leads()).toBe(true);
  });

  it('fails a transaction whose statement changes the wrong number of rows, as the other drivers do', async () => {
    const driver = origin().open().pool.driver('a');
    await run(driver.run('CREATE TABLE things (id TEXT)'));
    const failed = await Effect.runPromise(
      Effect.flip(
        driver.transaction([
          { sql: 'INSERT INTO things VALUES (?)', parameters: ['one'] },
          { sql: "DELETE FROM things WHERE id = 'none'", expectedChanges: 1 },
        ]),
      ),
    );
    expect(failed).toBeInstanceOf(SQLiteChangesMismatch);
    expect((failed as SQLiteChangesMismatch).index).toBe(1);
    expect(await things(driver)).toEqual([]);
  });

  it('lists, measures and deletes its files', async () => {
    const { pool } = origin().open();
    await run(pool.driver('a').run('CREATE TABLE things (id TEXT)'));
    await run(pool.driver('b').run('CREATE TABLE things (id TEXT)'));
    expect([...(await run(pool.files))].sort()).toEqual(['a', 'b']);
    expect(await run(pool.bytes('a'))).toBeGreaterThan(0);
    expect(await run(pool.bytes('gone'))).toBe(0);
    await run(pool.remove('a'));
    expect(await run(pool.files)).toEqual(['b']);
  });

  it('names a file as its user named it, though the pool keeps its path as a URI', async () => {
    const { pool } = origin().open();
    const file = 'replica/todos·mac';
    await run(pool.driver(file).run('CREATE TABLE things (id TEXT)'));
    expect(await run(pool.files)).toEqual([file]);
    await run(pool.remove(file));
    expect(await run(pool.files)).toEqual([]);
  });
});

const list = OpfsSQLite.databases(['device'], {
  account: OpfsSQLite.each(['saved']),
});

class Databases extends Context.Service<
  Databases,
  LevelOf<typeof list, SQLiteDriver>
>()('Test/service/Databases') {
  static readonly list = list;
}

describe('OpfsSQLite.under', () => {
  it('keeps the accounts it is told to, as IDB.under does', async () => {
    const { pool } = origin().open();
    for (const file of [
      'connect:device',
      'connect:account:a:saved',
      'connect:account:b:saved',
      'connect:account:b:saved/todos·c1',
      'connect:account:a:gone',
      'other:device',
    ])
      await run(pool.driver(file).run('CREATE TABLE t (x)'));
    const databases = await run(
      Effect.gen(function* () {
        return yield* Databases;
      }).pipe(
        Effect.provide(
          OpfsSQLite.under(Databases, 'connect', { pool, tidy: true }),
        ),
      ),
    );
    await run(databases.account.keep(['b']));
    expect([...(await run(pool.files))].sort()).toEqual([
      'connect:account:b:saved',
      'connect:account:b:saved/todos·c1',
      'connect:device',
      'other:device',
    ]);
  });
});

describe('the names of an OPFS pool’s files', () => {
  it('reads each kept URI path back as the name its user gave, without journals', () => {
    expect(
      filesIn([
        '/replica/todos%C2%B7mac',
        '/replica/todos%C2%B7mac-journal',
        '/device',
        '/100%',
      ]),
    ).toEqual(['replica/todos·mac', 'device', '100%']);
  });

  it('removes a file by every kept path that reads back as it or as its journal', () => {
    expect(
      keptFor('replica/todos·mac', [
        '/replica/todos%C2%B7mac',
        '/replica/todos%C2%B7mac-wal',
        '/replica/todos%C2%B7pi',
      ]),
    ).toEqual(['/replica/todos%C2%B7mac', '/replica/todos%C2%B7mac-wal']);
  });
});
