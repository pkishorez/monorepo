import 'fake-indexeddb/auto';
import { testOrigin } from '@kestack/std-toolkit/db/sqlite/opfs/testing';
import { Effect } from 'effect';
import { describe, expect } from 'vitest';
import type { ReplicaStorageShape } from '../../contract/index.js';
import { ReplicaIdb } from '../idb.js';
import { ReplicaMemory } from '../memory.js';
import { ReplicaOpfs } from '../opfs.js';
import { live, storageOf } from './suite.js';

const rows = [
  { id: 'true', value: { flag: true } },
  { id: 'false', value: { flag: false } },
  { id: 'one', value: { flag: 1 } },
  { id: 'zero', value: { flag: 0 } },
  { id: 'half', value: { flag: 1.5 } },
  { id: 'text-one', value: { flag: '1' } },
  { id: 'text-true', value: { flag: 'true' } },
  { id: 'null', value: { flag: null } },
  { id: 'missing', value: {} },
];

const filters: ReadonlyArray<unknown> = [
  true,
  false,
  1,
  0,
  1.5,
  '1',
  'true',
  null,
];

const answers = (storage: ReplicaStorageShape) =>
  Effect.gen(function* () {
    const table = yield* storage.open({
      path: 'parity',
      shape: 'v1',
      indexes: [['flag']],
    });
    yield* table.write({ put: rows, remove: [], meta: {} });
    return yield* Effect.forEach(filters, (value) =>
      Effect.map(table.read({ index: ['flag'], values: [[value]] }), (found) =>
        found.map(({ id }) => id).sort(),
      ),
    );
  });

describe('filters agree across drivers', () => {
  live('on booleans, numbers, strings and null', () =>
    Effect.gen(function* () {
      const memory = yield* answers(
        yield* storageOf(ReplicaMemory.layer({ prefix: 'parity' })),
      );
      const idb = yield* answers(
        yield* storageOf(ReplicaIdb.layer({ prefix: `parity-${Date.now()}` })),
      );
      const opfs = yield* answers(
        yield* storageOf(
          ReplicaOpfs.layer({
            prefix: 'parity',
            pool: testOrigin().open().pool,
          }),
        ),
      );
      expect(memory).toEqual([
        ['true'],
        ['false'],
        ['one'],
        ['zero'],
        ['half'],
        ['text-one'],
        ['text-true'],
        ['missing', 'null'],
      ]);
      expect(idb).toEqual(memory);
      expect(opfs).toEqual(memory);
    }),
  );
});
