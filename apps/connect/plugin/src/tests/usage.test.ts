import 'fake-indexeddb/auto';
import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { Actor, Runtime } from '@kestack/kabuki';
import { Replica } from '@kestack/std-toolkit/replica';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Plugin as Server } from '../server/index.ts';
import { type Computer, Plugin, Transports } from '../ui/index.ts';
import { kitLayer } from '../ui/store/kit.ts';
import { idbDevice } from '../ui/store/tree/tree.ts';
import {
  accountBytes,
  placeOf,
  sizeOf,
  usageBytes,
} from '../ui/store/tree/usage.ts';
import { BooksPlugin, booksServer, watchBooks } from './books.ts';

const Books = Plugin.replica(BooksPlugin, { books: { from: watchBooks } });

const BooksOn = Replica.read('UsageBooksOn', {
  uses: [Books],
  args: Schema.Struct({ computer: Schema.String }),
  query:
    ({ computer }) =>
    (q) =>
      q.from({ book: Books.at(computer).books }),
});

const Shelves = Actor.define('UsageShelves', {
  requires: [Books, Plugin.Connect],
  data: { nas: BooksOn.result, computers: Plugin.Computers.result },
}).build({
  data: {
    nas: BooksOn.follow(() => ({ computer: 'nas' })),
    computers: Plugin.Computers.follow(() => ({})),
  },
});

const names = async () =>
  (await indexedDB.databases())
    .flatMap(({ name }) => (name === undefined ? [] : [name]))
    .sort();

const make = (name: string, rows: ReadonlyArray<object> = []) =>
  new Promise<void>((resolve, reject) => {
    const request = indexedDB.open(name, 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore('chunks', { autoIncrement: true });
    request.onsuccess = () => {
      const database = request.result;
      const transaction = database.transaction('chunks', 'readwrite');
      for (const row of rows) transaction.objectStore('chunks').add(row);
      transaction.oncomplete = () => {
        database.close();
        resolve();
      };
    };
    request.onerror = () => reject(request.error);
  });

beforeEach(async () => {
  for (const name of await names())
    await new Promise((resolve) => {
      const request = indexedDB.deleteDatabase(name);
      request.onsuccess = request.onerror = resolve;
    });
});

const NAS: ReadonlyArray<Computer> = [{ id: 'nas', name: 'NAS', online: true }];

const synced = (account: string) =>
  Effect.gen(function* () {
    const nas = yield* Server.test(
      BooksPlugin,
      booksServer([
        { id: 'n1', title: 'Dune', read: true },
        { id: 'n2', title: 'Emma', read: false },
      ]),
      { computer: 'nas' },
    );
    const device = idbDevice();
    const context = yield* Layer.build(
      kitLayer({ account, replicas: [Books], device }).pipe(
        Layer.provideMerge(
          Transports.fake({
            account,
            computers: yield* SubscriptionRef.make(NAS),
            protocol: () => nas.protocol,
          }),
        ),
      ),
    );
    const runtime = yield* Runtime.scoped(Shelves, {
      layer: Layer.succeedContext(context),
    });
    yield* Effect.promise(() =>
      vi.waitFor(
        () => {
          const { value } = runtime.root.data.nas;
          expect(value._tag === 'Success' ? value.value?.length : 0).toBe(2);
        },
        { timeout: 3000, interval: 5 },
      ),
    );
    return device;
  });

describe('the size of what an app keeps on this device', () => {
  it('places each database of the tree under its account and Computer', () => {
    const root = 'connect-plugin';
    expect(placeOf(root, 'connect-plugin:device')).toEqual({ _tag: 'Device' });
    expect(placeOf(root, 'connect-plugin:account:a:replica/connect')).toEqual({
      _tag: 'Account',
      account: 'a',
    });
    expect(placeOf(root, 'connect-plugin:account:a:replica/books·c1')).toEqual({
      _tag: 'Rows',
      account: 'a',
      computer: 'c1',
    });
    expect(placeOf(root, 'connect-plugin:account:a:computer:c1:files')).toEqual(
      { _tag: 'Files', account: 'a', computer: 'c1' },
    );
    expect(placeOf(root, 'connect-plugin')).toBeNull();
    expect(placeOf(root, 'video-offline')).toBeNull();
  });

  it('counts the bytes of text, numbers, files and nested values', () => {
    expect(sizeOf('ab')).toBe(2);
    expect(sizeOf('é')).toBe(2);
    expect(sizeOf(new Uint8Array(10))).toBe(10);
    expect(sizeOf(new Blob(['12345']))).toBe(5);
    expect(sizeOf({ a: 1, b: [true, null] })).toBe(1 + 8 + 1 + 4);
  });

  it('counts each Computer’s rows and Files, apart from the account’s own', async () => {
    const usage = await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const device = yield* synced('ada');
          yield* Effect.promise(() =>
            make('connect-plugin:account:ada:computer:nas:files', [
              { bytes: new Uint8Array(1000) },
            ]),
          );
          return yield* device.usage;
        }),
      ),
    );
    const [ada] = usage.accounts;
    expect(ada?.account).toBe('ada');
    expect(ada?.ownBytes).toBeGreaterThan(0);
    expect(ada?.computers).toHaveLength(1);
    const nas = ada!.computers[0]!;
    expect(nas.computer).toBe('nas');
    expect(nas.rows).toBe(2);
    expect(nas.rowBytes).toBeGreaterThan(0);
    expect(nas.fileBytes).toBeGreaterThanOrEqual(1000);
    expect(accountBytes(ada!)).toBe(
      ada!.ownBytes + nas.rowBytes + nas.fileBytes,
    );
    expect(usageBytes(usage)).toBe(usage.deviceBytes + accountBytes(ada!));
  });

  it('keeps every account apart, and finds nothing once every account is cleared', async () => {
    await make('connect-plugin:account:bob:replica/books·pi', [
      { _e: 'Book', _d: false, title: 'Ulysses' },
      { _e: 'Book', _d: true, title: 'Gone' },
      { _e: 'ReplicaCursor', scope: 'books' },
    ]);
    const device = idbDevice();
    const before = await Effect.runPromise(device.usage);
    expect(before.accounts.map(({ account }) => account)).toEqual(['bob']);
    expect(before.accounts[0]?.computers[0]).toMatchObject({
      computer: 'pi',
      rows: 1,
    });
    await Effect.runPromise(device.keepAccounts([]));
    const after = await Effect.runPromise(device.usage);
    expect(after.accounts).toEqual([]);
    expect(
      (await names()).filter((name) => name.includes(':account:')),
    ).toEqual([]);
  });
});
