import { Layer } from 'effect';
import { Runner } from '../contract/index.js';
import { moveDefaults, take } from './defaults.js';
import { begin, check } from './fresh.js';
import { host } from './host.js';
import { freePort, runnersOf } from './runners.js';

export const layer = (cloud: string, packages: string) =>
  Layer.sync(Runner, () =>
    Runner.of({
      moveDefaults: moveDefaults(packages),
      check,
      begin,
      take,
      runner: runnersOf(cloud),
      port: freePort,
      host,
    }),
  );
