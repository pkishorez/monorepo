import { spawn } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { once } from 'node:events';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Effect, Exit, Layer } from 'effect';
import { expect, it } from 'vitest';
import { emptyPlace } from '../../../tests/fixtures/place.ts';
import { folderLayer } from '../../folder/real/index.ts';
import { SingleInstance } from '../contract/index.ts';
import { singleInstanceLayer } from '../real/index.ts';
import { socketPathOf } from '../real/place.ts';

const claiming = <A, E>(
  root: string,
  use: (claim: SingleInstance['Service']['claim']) => Effect.Effect<A, E>,
) =>
  Effect.runPromise(
    Effect.flatMap(SingleInstance, ({ claim }) => use(claim)).pipe(
      Effect.provide(
        singleInstanceLayer.pipe(Layer.provide(folderLayer(root))),
      ),
    ),
  );

const tagOf = <A, E extends { readonly _tag: string }, R>(
  work: Effect.Effect<A, E, R>,
) => Effect.map(Effect.flip(work), ({ _tag }) => _tag);

it('lets one in, refuses the next, and lets one in again after it', async () => {
  const root = emptyPlace();
  const second = await claiming(root, (claim) =>
    Effect.gen(function* () {
      const refused = yield* Effect.scoped(
        Effect.andThen(claim, Effect.scoped(tagOf(claim))),
      );
      yield* Effect.scoped(claim);
      return refused;
    }),
  );
  expect(second).toBe('AlreadyRunning');
  expect(readdirSync(root)).toEqual([]);
});

it('keeps the first one running after it refused another', async () => {
  const tags = await claiming(emptyPlace(), (claim) =>
    Effect.scoped(
      Effect.andThen(
        claim,
        Effect.all([Effect.scoped(tagOf(claim)), Effect.scoped(tagOf(claim))]),
      ),
    ),
  );
  expect(tags).toEqual(['AlreadyRunning', 'AlreadyRunning']);
});

it('takes the place of one that crashed, and lets only one do so', async () => {
  const root = emptyPlace();
  const path = socketPathOf(join(root, 'running.sock'));
  const crashed = spawn(process.execPath, [
    fileURLToPath(new URL('./claimer.mjs', import.meta.url)),
    path,
  ]);
  await once(crashed.stdout, 'data');
  const before = await claiming(root, (claim) => Effect.scoped(tagOf(claim)));
  crashed.kill('SIGKILL');
  await once(crashed, 'exit');
  expect(existsSync(path)).toBe(true);

  const claims = await claiming(root, (claim) =>
    Effect.scoped(
      Effect.all(
        Array.from({ length: 8 }, () => Effect.exit(claim)),
        { concurrency: 'unbounded' },
      ),
    ),
  );
  expect(before).toBe('AlreadyRunning');
  expect(claims.filter(Exit.isSuccess)).toHaveLength(1);
});

it('works in a folder too deep for a socket', async () => {
  const root = join(emptyPlace(), 'deep'.repeat(30));
  const second = await claiming(root, (claim) =>
    Effect.scoped(Effect.andThen(claim, Effect.scoped(tagOf(claim)))),
  );
  expect(second).toBe('AlreadyRunning');
});
