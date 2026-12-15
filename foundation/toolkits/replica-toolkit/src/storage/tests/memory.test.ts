import { Effect } from 'effect';
import { describe, expect } from 'vitest';
import { ReplicaMemory } from '../memory.js';
import { live, storageOf, storageSuite } from './suite.js';

storageSuite('ReplicaMemory.shared()', () => {
  const shared = ReplicaMemory.shared();
  return { tab: (prefix) => shared.layer({ prefix }) };
});

describe('ReplicaMemory.layer()', () => {
  live('keeps a new store each time it is built', () =>
    Effect.scoped(
      Effect.gen(function* () {
        const layer = ReplicaMemory.layer();
        const a = yield* storageOf(layer);
        const b = yield* storageOf(layer);
        expect(a.engine).toBe('memory');
        expect(a.prefix).toBe('memory');
        const table = yield* a.open({
          path: 'tasks',
          shape: 'v1',
          indexes: [],
        });
        yield* table.write({
          put: [{ id: '1', value: 1 }],
          remove: [],
          meta: {},
        });
        expect(yield* a.list('')).toEqual(['tasks']);
        expect(yield* b.list('')).toEqual([]);
      }),
    ),
  );
});
