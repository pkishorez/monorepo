import { testOrigin } from '@kestack/std-toolkit/db/sqlite/opfs/testing';
import { Effect } from 'effect';
import { describe, expect } from 'vitest';
import { ReplicaOpfs } from '../opfs.js';
import { live, storageOf, storageSuite } from './suite.js';

storageSuite('ReplicaOpfs, two pages of one origin', () => {
  const origin = testOrigin();
  return {
    tab: (prefix) => ReplicaOpfs.layer({ prefix, pool: origin.open().pool }),
  };
});

describe('ReplicaOpfs indexes', () => {
  live('makes a SQLite index for each index of a table', () =>
    Effect.gen(function* () {
      const page = testOrigin().open();
      const storage = yield* storageOf(
        ReplicaOpfs.layer({ prefix: 'indexed', pool: page.pool }),
      );
      yield* storage.open({
        path: 'account/a1/tasks',
        shape: 'v1',
        indexes: [['projectId'], ['projectId', 'status']],
      });
      const sql = page.pool.driver('replica/indexed');
      const indexes = yield* sql.all(
        "SELECT name FROM sqlite_master WHERE type = 'index' AND name LIKE 'r%'",
      );
      expect(indexes.map((row) => row['name']).sort()).toEqual([
        'r1:["projectId","status"]',
        'r1:["projectId"]',
      ]);
      const plan = yield* sql.all(
        `EXPLAIN QUERY PLAN SELECT id FROM "r1" WHERE json_extract(value, '$."projectId"') = ?`,
        ['p1'],
      );
      expect(JSON.stringify(plan)).toContain('USING INDEX');
    }),
  );
});
