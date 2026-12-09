import { Effect, Layer } from 'effect';
import { Locks } from '../../locks/contract/index.js';
import { Packages } from '../../packages/contract/index.js';
import { Plugins } from '../contract/index.js';
import { host } from './host.js';
import { release, SOURCES_ENV } from './release.js';
import { freePort, runnerOf } from './runners.js';

export { SOURCES_ENV };

export const layer = (cache: string) =>
  Layer.effect(
    Plugins,
    Effect.gen(function* () {
      const packages = yield* Packages;
      const locks = yield* Locks;
      const sources = yield* Effect.sync(() => process.env[SOURCES_ENV] ?? '');
      return Plugins.of({
        release: release({ cache, sources, packages, locks }),
        runner: runnerOf,
        port: freePort,
        host,
      });
    }),
  );
