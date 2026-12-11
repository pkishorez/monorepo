import 'fake-indexeddb/auto';
import { Context, Effect } from 'effect';
import { expect, it } from 'vitest';
import { IDB } from '../../db/idb/index.js';
import type { IDBLevel } from '../../db/idb/databases/index.js';
import { IdbStore } from '../store/idb/index.js';
import {
  entry,
  Entry,
  eventually,
  idsOf,
  makeBackend,
  makeTab,
  run,
  start,
} from './fixtures.js';

/*
 * On IndexedDB: an Instance is a database of its own, a Window loads from
 * it through the `by` index, and a reload resumes each scope's cursor.
 */

it('loads a Window from IndexedDB on demand after a reload, and resumes its cursor', () =>
  run(
    Effect.gen(function* () {
      const name = `reload-${crypto.randomUUID()}`;
      const backend = makeBackend();
      backend.put(Entry, entry('e1', 'w1', 1));
      backend.put(Entry, entry('e2', 'w1', 2));
      const last = backend.put(Entry, entry('f1', 'w2', 1));
      // The first visit syncs both Windows.
      yield* Effect.scoped(
        Effect.gen(function* () {
          const page = yield* start(makeTab(backend), IdbStore.make({ name }));
          yield* eventually(() =>
            expect(idsOf(page.entries())).toEqual(['e2', 'e1']),
          );
          page.send({ _tag: 'Picked', walletId: 'w2' });
          yield* eventually(() =>
            expect(idsOf(page.entries())).toEqual(['f1']),
          );
        }),
      );
      const databases = yield* Effect.promise(() => indexedDB.databases());
      expect(
        databases
          .map(({ name }) => name)
          .filter((each) => each?.startsWith(name)),
      ).toEqual([`${name}/pocket·a`]);

      // After a reload, with the Gate shut: the Window loads from IndexedDB alone.
      const tab = makeTab(backend, { gate: false });
      const page = yield* start(tab, IdbStore.make({ name }));
      yield* eventually(() =>
        expect(page.entries().value).toMatchObject({
          _tag: 'Success',
          stale: true,
        }),
      );
      expect(idsOf(page.entries())).toEqual(['e2', 'e1']);
      expect(tab.Pocket.at('a').entries.size).toBe(2);
      expect(tab.reads).toEqual([]);

      // Opened, the Window's Strategy resumes from its own cursor.
      backend.reads.length = 0;
      yield* tab.setGate(true);
      yield* eventually(() =>
        expect(page.entries().value).toMatchObject({ stale: false }),
      );
      const read = backend.reads.find((each) => each.wallet === 'w1');
      expect(read?.after).toBe('0000000002');
      expect(last.meta._u).toBe('0000000003');
    }),
  ));

const list = IDB.databases([], { account: IDB.each(['replica']) });
class Databases extends Context.Service<Databases, IDBLevel<typeof list>>()(
  'Test/replica/Databases',
) {
  static readonly list = list;
}

it('a Store placed at a level of IDB.databases is kept with its id, and goes with it', () =>
  run(
    Effect.gen(function* () {
      const root = `level-${crypto.randomUUID()}`;
      const databases = yield* Effect.provide(
        Effect.service(Databases),
        IDB.under(Databases, root),
      );
      const name = databases.account.at('a').nameOf('replica');
      const backend = makeBackend();
      backend.put(Entry, entry('e1', 'w1', 1));
      yield* Effect.scoped(
        Effect.gen(function* () {
          const page = yield* start(makeTab(backend), IdbStore.make({ name }));
          yield* eventually(() =>
            expect(idsOf(page.entries())).toEqual(['e1']),
          );
        }),
      );
      const left = Effect.map(
        Effect.promise(() => indexedDB.databases()),
        (all) =>
          all.flatMap(({ name }) => (name?.startsWith(root) ? [name] : [])),
      );
      expect(yield* left).toEqual([`${root}:account:a:replica/pocket·a`]);

      yield* databases.account.keep(['a']);
      expect(yield* left).toEqual([`${root}:account:a:replica/pocket·a`]);
      yield* Effect.provide(
        Effect.service(Databases),
        IDB.under(Databases, root, { tidy: true }),
      );
      expect(yield* left).toEqual([`${root}:account:a:replica/pocket·a`]);

      yield* databases.account.keep([]);
      expect(yield* left).toEqual([]);
    }),
  ));
