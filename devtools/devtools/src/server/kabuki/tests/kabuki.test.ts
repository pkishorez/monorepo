import {
  existsSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NodeServices } from '@effect/platform-node';
import { Effect, Fiber, Stream } from 'effect';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Kabuki, kabukiLive } from '../index.js';

describe('Kabuki', () => {
  let folder: string;

  beforeEach(() => {
    folder = realpathSync(mkdtempSync(join(tmpdir(), 'kabuki-core-')));
    vi.stubEnv('XDG_DATA_HOME', join(folder, 'data'));
    writeFileSync(
      join(folder, 'package.json'),
      JSON.stringify({ name: 'slow', scripts: { 'build:fake': 'node b.cjs' } }),
    );
    writeFileSync(
      join(folder, 'b.cjs'),
      `require('node:fs').writeFileSync('started', String(process.pid)); setInterval(() => {}, 1000);`,
    );
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(folder, { recursive: true, force: true });
  });

  it('kills a build when the one who asked for it leaves', () =>
    Effect.gen(function* () {
      const { fakeApps } = yield* Kabuki;
      const asking = yield* Effect.forkChild(
        Effect.flatMap(fakeApps.operations.startFakeApp({ folder }), (events) =>
          Stream.runDrain(Stream.fromQueue(events)),
        ).pipe(Effect.scoped),
      );
      const started = join(folder, 'started');
      while (!existsSync(started) || readFileSync(started, 'utf8') === '')
        yield* Effect.sleep('20 millis');
      yield* Fiber.interrupt(asking);
      expect(() =>
        process.kill(Number(readFileSync(started, 'utf8')), 0),
      ).toThrow();
      expect(fakeApps.model.building).toEqual([]);
    }).pipe(
      Effect.provide(kabukiLive({ origin: 'http://devtools' })),
      Effect.provide(NodeServices.layer),
      Effect.scoped,
      Effect.runPromise,
    ));
});
