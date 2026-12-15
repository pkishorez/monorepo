import 'fake-indexeddb/auto';
import { Effect } from 'effect';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { deviceHere } from '@kestack/connect-plugin-ui/testing';
import {
  files as names,
  freshPool,
  keepRows,
  keptIn,
  make,
  pool,
} from './pool.ts';

vi.mock('../../../ui/src/store/tree/pool.ts', async () => ({
  poolHere: (await import('./pool.ts')).pool,
}));

const indexedDBNames = async () =>
  (await indexedDB.databases()).flatMap(({ name }) =>
    name === undefined ? [] : [name],
  );

const makeIndexedDB = (name: string) =>
  new Promise<void>((resolve, reject) => {
    const request = indexedDB.open(name);
    request.onsuccess = () => {
      request.result.close();
      resolve();
    };
    request.onerror = () => reject(request.error);
  });

const keepOlder = (account: string, picked: string) =>
  Effect.runPromise(
    pool()
      .driver(`connect-plugin:account:${account}:replica/connect`)
      .transaction([
        {
          sql: 'CREATE TABLE "connect" (pk TEXT, sk TEXT, _e TEXT, _v TEXT, _u TEXT, _d INTEGER, data TEXT)',
        },
        {
          sql: `INSERT INTO "connect" VALUES ('Computer', 'mac', 'Computer', 'v1', '01A', 0, '{"id":"mac","_v":"v1"}')`,
        },
        {
          sql: `INSERT INTO "connect" VALUES ('Picked', 'picked', 'Picked', 'v1', '01A', 0, ?)`,
          parameters: [
            JSON.stringify({ computer: picked, id: 'picked', _v: 'v1' }),
          ],
        },
      ]),
  );

beforeEach(() => {
  freshPool();
});

describe('tidy', () => {
  it('deletes the files of every account but those asked, and forgets the last one when it goes', async () => {
    await keepRows('a', 'mac', ['dune']);
    await keepRows('b', 'mac', ['dune']);
    await Effect.runPromise(deviceHere().remember('b'));
    await Effect.runPromise(deviceHere().keepAccounts(['a']));
    expect(await names()).toEqual(['connect-plugin:device', 'replica/a']);
    expect(await Effect.runPromise(deviceHere().lastAccount)).toBeNull();
  });

  it('deletes what an older kit kept, and keeps the Computer picked for each account', async () => {
    await keepOlder('a', 'studio');
    await keepOlder('b', 'mac');
    await make('connect-plugin:account:a:replica/books·mac');
    await make('connect-plugin');
    await makeIndexedDB('connect-plugin:device');
    await makeIndexedDB('connect-plugin:account:a:replica/connect');
    await makeIndexedDB('video-offline');
    await Effect.runPromise(deviceHere().lastAccount);
    expect(
      (await names()).filter((name) => name !== 'connect-plugin:device'),
    ).toEqual(['replica/a', 'replica/b']);
    expect((await keptIn('a', 'picked')).join()).toContain('studio');
    expect((await keptIn('b', 'picked')).join()).toContain('mac');
    expect(await indexedDBNames()).toEqual(['video-offline']);
  });

  it('deletes an older kit’s file that holds no pick', async () => {
    await make('connect-plugin:account:a:replica/connect');
    await Effect.runPromise(deviceHere().lastAccount);
    expect((await names()).filter((name) => name.includes('a'))).not.toContain(
      'connect-plugin:account:a:replica/connect',
    );
  });
});
