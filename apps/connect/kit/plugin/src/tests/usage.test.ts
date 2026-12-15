import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { Actor, Runtime } from '@kestack/kabuki';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Plugin as Server } from '../server.ts';
import { type Computer, Plugin, Replica, Transports } from '../ui.ts';
import {
  fakeHere,
  accountBytes,
  Computers,
  usageBytes,
  kitLayer,
  poolDevice,
  fakeHost,
} from '@kestack/connect-plugin-ui/testing';
import { BooksPlugin, booksServer, watchBooks } from './books.ts';
import { files as names, freshPool, keepRows, pool } from './pool.ts';

const Books = Plugin.collection('books', {
  plugin: BooksPlugin,
  from: watchBooks,
});

const BooksOn = Replica.query('UsageBooksOn', {
  requires: { books: Books },
  args: Schema.Struct({ computer: Schema.String }),
  query:
    ({ computer }, { books }) =>
    (q) =>
      q.from({ book: books.at({ computer }) }),
});

const Shelves = Actor.define('UsageShelves', {
  requires: Replica.requires(BooksOn, Computers),
  data: { nas: BooksOn.data, computers: Computers.data },
}).build({
  data: {
    nas: BooksOn.read(() => ({ computer: 'nas' })),
    computers: Computers.read(() => ({})),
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
      kitLayer({
        account,
        collections: [Books],
        device,
        here: fakeHere(),
        host: fakeHost().layer,
      }).pipe(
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
    await keepRows('bob', 'pi', ['dune', 'emma']);
    const device = poolDevice(pool());
    const before = await Effect.runPromise(device.usage);
    expect(before.accounts.map(({ account }) => account)).toEqual(['bob']);
    expect(before.accounts[0]?.computers[0]).toMatchObject({
      computer: 'pi',
      rows: 2,
    });
    await Effect.runPromise(device.keepAccounts([]));
    const after = await Effect.runPromise(device.usage);
    expect(after.accounts).toEqual([]);
    expect(
      (await names()).filter((name) => name.startsWith('replica/')),
    ).toEqual([]);
  });
});
