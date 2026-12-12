import { IDBFactory } from 'fake-indexeddb';
import { Context, Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { IDB } from '../index.js';
import type { IDBLevel, IDBUnderOptions } from '../databases/index.js';

const list = IDB.databases(['device'], {
  account: IDB.each(['saved', 'preferences'], {
    computer: IDB.each(['status']),
  }),
});

class Databases extends Context.Service<Databases, IDBLevel<typeof list>>()(
  'Test/service/Databases',
) {
  static readonly list = list;
}

type AccountDatabases = IDBLevel<typeof Databases.list.groups.account>;

const opened = (options: IDBUnderOptions) =>
  Effect.runPromise(
    Effect.gen(function* () {
      return yield* Databases;
    }).pipe(Effect.provide(IDB.under(Databases, 'connect', options))),
  );

const create = (factory: IDBFactory, name: string) =>
  new Promise<void>((resolve, reject) => {
    const request = factory.open(name);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      request.result.close();
      resolve();
    };
  });

const browserWith = async (names: ReadonlyArray<string>) => {
  const indexedDB = new IDBFactory();
  for (const name of names) await create(indexedDB, name);
  const left = async () =>
    (await indexedDB.databases())
      .flatMap(({ name }) => (name === undefined ? [] : [name]))
      .sort();
  const databases = await opened({ indexedDB });
  return { indexedDB, left, databases };
};

const BROWSER = [
  'connect:device',
  'connect:account:a:saved',
  'connect:account:a:cache',
  'connect:account:a:computer:c1:status',
  'connect:account:a:computer:c1:old',
  'connect:account:ab:saved',
  'connect:account:b:saved',
  'connect:account:b:computer:c2:status',
  'connect-fake:account:b:saved',
  'other:account:b:saved',
];

describe('IDB.databases', () => {
  it('opens each database under its name, one level at a time', async () => {
    const { indexedDB, databases } = await browserWith([]);
    const account: AccountDatabases = databases.account.at('a');
    (await databases.database('device').open()).close();
    (await account.database('saved').open()).close();
    (await account.computer.at('c1').database('status').open()).close();
    expect(
      (await indexedDB.databases()).map(({ name }) => name).sort(),
    ).toEqual([
      'connect:account:a:computer:c1:status',
      'connect:account:a:saved',
      'connect:device',
    ]);
  });

  it('opens only what the list names, under ids that are plain', async () => {
    const { databases } = await browserWith([]);
    // @ts-expect-error not in the list
    expect(() => databases.database('saved')).toThrow();
    expect(() => databases.account.at('a:b')).toThrow();
    expect(() => databases.account.at('')).toThrow();
    expect(() => databases.account.at('a/b')).toThrow();
  });

  it('names a database of a level in full, for code that names its own under it', async () => {
    const { databases } = await browserWith([]);
    expect(databases.nameOf('device')).toBe('connect:device');
    expect(databases.account.at('a').computer.at('c1').nameOf('status')).toBe(
      'connect:account:a:computer:c1:status',
    );
    // @ts-expect-error not in the list
    expect(() => databases.nameOf('saved')).toThrow();
  });

  it('refuses a list with a name that is empty, holds the separator, or is "database"', () => {
    expect(() => IDB.databases(['a:b'])).toThrow();
    expect(() => IDB.databases([''])).toThrow();
    expect(() => IDB.databases(['a/b'])).toThrow();
    expect(() => IDB.each([], { database: IDB.each([]) })).toThrow();
    expect(() => IDB.each([], { nameOf: IDB.each([]) })).toThrow();
    expect(() => IDB.under(Databases, 'con:nect')).toThrow();
    expect(() =>
      IDB.each([], JSON.parse('{"__proto__": {"_tag": "IDBEach"}}')),
    ).toThrow();
  });

  it('builds only a Service shaped by its own list', () => {
    class Other extends Context.Service<Other, { readonly n: number }>()(
      'Test/service/Other',
    ) {
      static readonly list = list;
    }
    // @ts-expect-error its shape is not IDBLevel<typeof list>
    expect(() => IDB.under(Other, 'other')).not.toThrow();
  });

  it('skips a stray name that only an inherited property would match', async () => {
    const { left, databases } = await browserWith([
      'connect:account:a:constructor:x:status',
      'connect:account:a:saved',
    ]);
    await Effect.runPromise(databases.account.keep(['a']));
    expect(await left()).toEqual(['connect:account:a:saved']);
  });

  it('keeps the ids it is told to, and deletes every other with all under it', async () => {
    const { left, databases } = await browserWith(BROWSER);
    const deleted = await Effect.runPromise(databases.account.keep(['a']));
    expect([...deleted].sort()).toEqual([
      'connect:account:a:cache',
      'connect:account:a:computer:c1:old',
      'connect:account:ab:saved',
      'connect:account:b:computer:c2:status',
      'connect:account:b:saved',
    ]);
    expect(await left()).toEqual([
      'connect-fake:account:b:saved',
      'connect:account:a:computer:c1:status',
      'connect:account:a:saved',
      'connect:device',
      'other:account:b:saved',
    ]);
  });

  it('keeps a group below without touching the level above', async () => {
    const { left, databases } = await browserWith(BROWSER);
    await Effect.runPromise(databases.account.at('a').computer.keep([]));
    expect(await left()).toContain('connect:account:a:saved');
    expect(await left()).not.toContain('connect:account:a:computer:c1:status');
    expect(await left()).toContain('connect:account:b:computer:c2:status');
  });

  it('keeping nothing deletes the whole group', async () => {
    const { left, databases } = await browserWith(BROWSER);
    await Effect.runPromise(databases.account.keep([]));
    expect(await left()).toEqual([
      'connect-fake:account:b:saved',
      'connect:device',
      'other:account:b:saved',
    ]);
  });

  it('fresh empties everything under its root first, and nothing else', async () => {
    const { indexedDB, left } = await browserWith(BROWSER);
    const databases = await opened({ indexedDB, fresh: true });
    expect(await left()).toEqual([
      'connect-fake:account:b:saved',
      'other:account:b:saved',
    ]);
    (await databases.database('device').open()).close();
    expect(await left()).toContain('connect:device');
  });

  it('tidy deletes the root and every name under it the list does not have', async () => {
    const { indexedDB, left } = await browserWith([
      ...BROWSER,
      'connect',
      'connect:old',
    ]);
    await opened({ indexedDB, tidy: true });
    expect(await left()).toEqual([
      'connect-fake:account:b:saved',
      'connect:account:a:computer:c1:status',
      'connect:account:a:saved',
      'connect:account:ab:saved',
      'connect:account:b:computer:c2:status',
      'connect:account:b:saved',
      'connect:device',
      'other:account:b:saved',
    ]);
  });

  it('a listed name owns the databases named under it with "/", as a Replica Store\'s', async () => {
    const { left, databases } = await browserWith([
      'connect:account:a:saved',
      'connect:account:a:saved/todos·c:1',
      'connect:account:a:cache/todos·c:1',
      'connect:account:b:saved/todos·c:1',
    ]);
    await Effect.runPromise(databases.account.keep(['a']));
    expect(await left()).toEqual([
      'connect:account:a:saved',
      'connect:account:a:saved/todos·c:1',
    ]);
    await Effect.runPromise(databases.account.keep([]));
    expect(await left()).toEqual([]);
  });

  it("tidy leaves a listed name's family, and deletes one the list does not name", async () => {
    const { indexedDB, left } = await browserWith([
      'connect:device/x·k:1',
      'connect:old/x·k:1',
      'connect:account:a:saved/x·k:1',
      'connect:account:a:old/x·k:1',
    ]);
    await opened({ indexedDB, tidy: true });
    expect(await left()).toEqual([
      'connect:account:a:saved/x·k:1',
      'connect:device/x·k:1',
    ]);
  });

  it('a delete held open elsewhere fails instead of waiting', async () => {
    const { indexedDB, databases } = await browserWith(BROWSER);
    const held = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('connect:account:b:saved');
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);
    });
    const exit = await Effect.runPromiseExit(databases.account.keep(['a']));
    expect(exit._tag).toBe('Failure');
    held.close();
  });
});
