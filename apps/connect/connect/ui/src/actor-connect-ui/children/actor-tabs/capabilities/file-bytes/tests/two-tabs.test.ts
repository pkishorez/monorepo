import { locks } from 'node:worker_threads';
import { Effect } from 'effect';
import { afterEach, expect, it, vi } from 'vitest';
import { AT, onDevice } from '../../../tests/device.ts';
import { FileBytes } from '../contract/index.ts';
import { fileBytesLayer } from '../real/index.ts';

afterEach(() => vi.unstubAllGlobals());

it('takes a file one tab has lost from another', async () => {
  vi.stubGlobal('navigator', {
    locks: {
      request: (name: string, _: unknown, held: () => Promise<void>) =>
        locks.request(name, held),
    },
  });
  const found = await onDevice(
    Effect.gen(function* () {
      const which = { ...AT, fileId: 'a' };
      const here = yield* FileBytes;
      expect(yield* here.read(which)).toBeNull();
      return yield* Effect.gen(function* () {
        const there = yield* FileBytes;
        yield* there.keep(which, new Blob(['four']));
        return yield* there.read(which);
      }).pipe(Effect.provide(fileBytesLayer()), Effect.scoped);
    }),
  );
  expect(found?.size).toBe(4);
});
