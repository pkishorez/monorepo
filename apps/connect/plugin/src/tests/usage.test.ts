import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { Actor, Runtime } from '@kestack/kabuki';
import { Replica } from '@kestack/std-toolkit/replica';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Plugin as Server } from '../server/index.ts';
import { type Computer, Plugin, Transports } from '../ui/index.ts';
import { fakeHere } from '../ui/services/here/fake/index.ts';
import { accountBytes, Computers, usageBytes } from '../ui/shared/index.ts';
import { kitLayer } from '../ui/store/kit.ts';
import { poolDevice } from '../ui/store/tree/tree.ts';
import { placeOf } from '../ui/store/tree/usage.ts';
import { BooksPlugin, booksServer, watchBooks } from './books.ts';
import { files as names, freshPool, pool } from './pool.ts';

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
  data: { nas: BooksOn.result, computers: Computers.result },
}).build({
  data: {
    nas: BooksOn.follow(() => ({ computer: 'nas' })),
    computers: Computers.follow(() => ({})),
  },
});

type Entry = Folder | File;

interface Folder {
  readonly kind: 'directory';
  readonly entries: Map<string, Entry>;
}

interface File {
  readonly kind: 'file';
  readonly bytes: number;
}

const handleOf = (folder: Folder): unknown => ({
  kind: 'directory',
  getDirectoryHandle: async (name: string, options?: { create?: boolean }) => {
    let found = folder.entries.get(name);
    if (found === undefined && options?.create === true)
      folder.entries.set(
        name,
        (found = { kind: 'directory', entries: new Map() }),
      );
    if (found?.kind !== 'directory')
      throw new DOMException('', 'NotFoundError');
    return handleOf(found);
  },
  entries: async function* () {
    for (const [name, entry] of folder.entries)
      yield [
        name,
        entry.kind === 'directory'
          ? handleOf(entry)
          : { kind: 'file', getFile: async () => ({ size: entry.bytes }) },
      ];
  },
});

const opfs: Folder = { kind: 'directory', entries: new Map() };

const keepFile = (path: ReadonlyArray<string>, bytes: number) => {
  let folder = opfs;
  for (const name of path.slice(0, -1)) {
    let next = folder.entries.get(name);
    if (next === undefined)
      folder.entries.set(
        name,
        (next = { kind: 'directory', entries: new Map() }),
      );
    folder = next as Folder;
  }
  folder.entries.set(path.at(-1)!, { kind: 'file', bytes });
};

vi.stubGlobal('navigator', {
  ...globalThis.navigator,
  storage: { getDirectory: async () => handleOf(opfs) },
});

beforeEach(() => {
  freshPool();
  opfs.entries.clear();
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
    const device = poolDevice(pool());
    const context = yield* Layer.build(
      kitLayer({ account, replicas: [Books], device, here: fakeHere() }).pipe(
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
    expect(placeOf(root, 'connect-plugin')).toBeNull();
    expect(placeOf(root, 'video-offline')).toBeNull();
  });

  it('counts each Computer’s rows and Files, apart from the account’s own', async () => {
    const usage = await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const device = yield* synced('ada');
          keepFile(
            ['connect-plugin', 'account', 'ada', 'computer', 'nas', 'dune.mp4'],
            1000,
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
    expect(nas.fileBytes).toBe(1000);
    expect(accountBytes(ada!)).toBe(
      ada!.ownBytes + nas.rowBytes + nas.fileBytes,
    );
    expect(usageBytes(usage)).toBe(usage.deviceBytes + accountBytes(ada!));
  });

  it('keeps every account apart, and finds nothing once every account is cleared', async () => {
    const books = pool().driver('connect-plugin:account:bob:replica/books·pi');
    await Effect.runPromise(
      books.transaction([
        { sql: 'CREATE TABLE books (pk TEXT, _e TEXT, _d INTEGER)' },
        { sql: "INSERT INTO books VALUES ('1', 'Book', 0)" },
        { sql: "INSERT INTO books VALUES ('2', 'Book', 1)" },
        { sql: "INSERT INTO books VALUES ('3', 'ReplicaCursor', 0)" },
        { sql: "INSERT INTO books VALUES ('4', '__snapshot', 0)" },
      ]),
    );
    const device = poolDevice(pool());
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
