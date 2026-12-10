import 'fake-indexeddb/auto';
import { Effect } from 'effect';
import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { Plugin } from '../ui/index.ts';
import { idbDevice } from '../ui/store/tree/tree.ts';
import { BooksPlugin, watchBooks } from './books.ts';

const Books = Plugin.replica(BooksPlugin, { books: { from: watchBooks } });

const Empty = Actor.define('Empty', {}).build({});
const page = Plugin.ui(
  BooksPlugin,
  View.make(Empty, () => null),
  { replicas: [Books] },
);

const names = async () =>
  (await indexedDB.databases())
    .flatMap(({ name }) => (name === undefined ? [] : [name]))
    .sort();

const make = (name: string) =>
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
  `connect-plugin:account:${id}:computer:c1:files`,
  `connect-plugin:account:${id}:computer:c2:files`,
];

beforeEach(async () => {
  for (const name of await names())
    await new Promise((resolve) => {
      const request = indexedDB.deleteDatabase(name);
      request.onsuccess = request.onerror = resolve;
    });
  for (const name of [...account('a'), ...account('b')]) await make(name);
});

describe('tidy', () => {
  it('keeps the accounts a Plan keeps, and forgets the last one when it goes', async () => {
    await Effect.runPromise(idbDevice().remember('b'));
    await page.tidy({ _tag: 'Accounts', keep: ['a'] });
    expect(
      (await names()).filter((name) => name.includes(':account:')),
    ).toEqual(account('a').sort());
    expect(await Effect.runPromise(idbDevice().lastAccount)).toBeNull();
  });

  it('keeps the Computers a Plan keeps, with the kit’s own Instance', async () => {
    await page.tidy({ _tag: 'Computers', account: 'a', keep: ['c1'] });
    expect(
      (await names()).filter((name) => name.includes(':account:a:')),
    ).toEqual([
      'connect-plugin:account:a:computer:c1:files',
      'connect-plugin:account:a:replica/books·c1',
      'connect-plugin:account:a:replica/connect',
    ]);
    expect(
      (await names()).filter((name) => name.includes(':account:b:')),
    ).toEqual(account('b').sort());
  });

  it('empties an account that keeps no Computer', async () => {
    await page.tidy({ _tag: 'Computers', account: 'a', keep: [] });
    expect(await names()).not.toContain(account('a')[0]);
    expect(
      (await names()).filter((name) => name.includes(':account:a:')),
    ).toEqual([]);
  });

  it('deletes what the kit kept before the tree, and refuses what is not a Plan', async () => {
    await make('connect-plugin');
    await Effect.runPromise(idbDevice().lastAccount);
    expect(await names()).not.toContain('connect-plugin');
    await expect(page.tidy({ _tag: 'Everything' })).rejects.toThrow();
    expect(
      (await names()).filter((name) => name.includes(':account:')).length,
    ).toBe(10);
  });
});
