import { Effect } from 'effect';
import { beforeAll, describe, expect, it } from 'vitest';
import { SQLite } from '@kestack/std-toolkit/db/sqlite';
import { makeNodeSQLite } from '@kestack/std-toolkit/db/sqlite/node';
import { cloudTable, storeOver } from '../index.js';

const base = makeNodeSQLite({ path: ':memory:' });
const storeOn = (database: typeof base) =>
  storeOver(SQLite.bind(cloudTable, { database, mode: 'persistent' }).layer);
const store = storeOn(base);

let runAfterNextRead: Effect.Effect<void> | null = null;
const removingMidway = storeOn({
  ...base,
  all: (sql, parameters) =>
    base.all(sql, parameters).pipe(
      Effect.tap(() => {
        const then = runAfterNextRead;
        runAfterNextRead = null;
        return then ?? Effect.void;
      }),
    ),
});

beforeAll(() =>
  Effect.runPromise(
    SQLite.bind(cloudTable, { database: base, mode: 'persistent' }).setup,
  ),
);

const run = <A, E>(effect: Effect.Effect<A, E>) =>
  Effect.runPromise(Effect.flip(effect).pipe(Effect.option));

describe("a User's Plugin list", () => {
  it('brings a removed Plugin back only together with placing it, so a Computer gone meanwhile leaves it removed', async () => {
    await Effect.runPromise(store.plugins.install('u1', 'todos', [], null));
    await Effect.runPromise(store.plugins.remove('u1', 'todos'));
    const failed = await run(
      store.plugins.install('u1', 'todos', ['c2'], {
        computer: 'gone',
        runner: 'process',
      }),
    );
    expect(failed).toMatchObject({
      _tag: 'Some',
      value: { _tag: 'ConnectionNotFound', id: 'gone' },
    });
    expect(await Effect.runPromise(store.plugins.list('u1'))).toEqual([]);
    expect(
      await Effect.runPromise(
        store.plugins.install('u1', 'todos', ['c2'], null),
      ),
    ).toMatchObject({ name: 'todos', off: ['c2'] });
  });

  it('refuses to turn on a Plugin removed while the turn-on was being written', async () => {
    await Effect.runPromise(store.plugins.install('u2', 'todos', ['c1'], null));
    runAfterNextRead = Effect.orDie(store.plugins.remove('u2', 'todos'));
    const failed = await run(
      removingMidway.plugins.turnOn('u2', 'todos', 'c1', null),
    );
    expect(failed).toMatchObject({
      _tag: 'Some',
      value: { _tag: 'PluginNotFound', name: 'todos' },
    });
    expect(await Effect.runPromise(store.plugins.list('u2'))).toEqual([]);
  });
});
