import 'fake-indexeddb/auto';
import { Effect } from 'effect';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Plugin } from '../ui/index.ts';
import { keepComputers } from '../ui/store/tree/tidy.ts';
import { deviceHere } from '../ui/store/tree/tree.ts';
import { BooksPlugin, watchBooks } from './books.ts';
import { files as names, freshPool, make } from './pool.ts';

vi.mock('../ui/store/tree/pool.ts', async () => ({
  poolHere: (await import('./pool.ts')).pool,
}));

const Books = Plugin.replica(BooksPlugin, { books: { from: watchBooks } });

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

const account = (id: string) => [
  `connect-plugin:account:${id}:replica/connect`,
  `connect-plugin:account:${id}:replica/books·c1`,
  `connect-plugin:account:${id}:replica/books·c2`,
];

beforeEach(async () => {
  freshPool();
  for (const name of [...account('a'), ...account('b')]) await make(name);
});

describe('tidy', () => {
  it('keeps the accounts asked, and forgets the last one when it goes', async () => {
    await Effect.runPromise(deviceHere().remember('b'));
    await Effect.runPromise(deviceHere().keepAccounts(['a']));
    expect(
      (await names()).filter((name) => name.includes(':account:')),
    ).toEqual(account('a').sort());
    expect(await Effect.runPromise(deviceHere().lastAccount)).toBeNull();
  });

  it('keeps the Computers asked, with the kit’s own Instance', async () => {
    const device = deviceHere();
    await Effect.runPromise(
      keepComputers(device, [Books], 'a', ['c1'], true).pipe(
        Effect.provide(device.store('a')),
      ),
    );
    expect(
      (await names()).filter((name) => name.includes(':account:a:')),
    ).toEqual([
      'connect-plugin:account:a:replica/books·c1',
      'connect-plugin:account:a:replica/connect',
    ]);
    expect(
      (await names()).filter((name) => name.includes(':account:b:')),
    ).toEqual(account('b').sort());
  });

  it('empties an account that keeps no Computer', async () => {
    const device = deviceHere();
    await Effect.runPromise(
      keepComputers(device, [Books], 'a', [], false).pipe(
        Effect.provide(device.store('a')),
      ),
    );
    expect(await names()).not.toContain(account('a')[0]);
    expect(
      (await names()).filter((name) => name.includes(':account:a:')),
    ).toEqual([]);
  });

  it('deletes what the kit kept before the tree, IndexedDB too', async () => {
    await make('connect-plugin');
    await makeIndexedDB('connect-plugin:device');
    await makeIndexedDB('connect-plugin:account:a:replica/connect');
    await makeIndexedDB('video-offline');
    await Effect.runPromise(deviceHere().lastAccount);
    expect(await names()).not.toContain('connect-plugin');
    expect(await indexedDBNames()).toEqual(['video-offline']);
  });
});
