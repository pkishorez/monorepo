import { Effect } from 'effect';
import { expect, it } from 'vitest';
import { testOrigin as origin } from '../../db/sqlite/drivers/opfs/testing.js';
import { SqliteStore } from '../store/sqlite/index.js';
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
 * On a pool of SQLite files: an Instance is a file of its own, a Window
 * loads from it after a reload.
 */

it('loads a Window from its SQLite file after a reload, with no read of the Backend', () =>
  run(
    Effect.gen(function* () {
      const { pool } = origin().open();
      const name = 'replica';
      const backend = makeBackend();
      backend.put(Entry, entry('e1', 'w1', 1));
      backend.put(Entry, entry('e2', 'w1', 2));
      yield* Effect.scoped(
        Effect.gen(function* () {
          const page = yield* start(
            makeTab(backend),
            SqliteStore.make({ pool, name }),
          );
          yield* eventually(() =>
            expect(idsOf(page.entries())).toEqual(['e2', 'e1']),
          );
        }),
      );
      expect(yield* pool.files).toEqual([`${name}/pocket·a`]);

      const tab = makeTab(backend, { gate: false });
      const page = yield* start(tab, SqliteStore.make({ pool, name }));
      yield* eventually(() =>
        expect(page.entries().value).toMatchObject({
          _tag: 'Success',
          stale: true,
        }),
      );
      expect(idsOf(page.entries())).toEqual(['e2', 'e1']);
      expect(tab.reads).toEqual([]);
    }),
  ));
