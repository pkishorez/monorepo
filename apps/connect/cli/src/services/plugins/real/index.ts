import { Effect, Layer } from 'effect';
import { Locks } from '../../locks/contract/index.js';
import { Versions } from '../../versions/contract/index.js';
import { Plugins } from '../contract/index.js';
import { moveDefaults } from './defaults.js';
import { begin } from './fresh.js';
import { host } from './host.js';
import { SOURCES_ENV, version } from './version.js';
import { freePort, runnerOf } from './runners.js';

export { SOURCES_ENV };

export const layer = (cache: string) =>
  Layer.effect(
    Plugins,
    Effect.gen(function* () {
      const versions = yield* Versions;
      const locks = yield* Locks;
      const sources = yield* Effect.sync(() => process.env[SOURCES_ENV] ?? '');
      return Plugins.of({
        version: version({ cache, sources, versions, locks }),
        moveDefaults,
        begin,
        runner: runnerOf,
        port: freePort,
        host,
      });
    }),
  );
