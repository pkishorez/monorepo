import { Layer } from 'effect';
import { Runner } from '../contract/index.js';
import { moveDefaults } from './defaults.js';
import { begin, check } from './fresh.js';
import { host } from './host.js';
import { freePort, runnerOf } from './runners.js';

export const layer = (cloud: string) =>
  Layer.succeed(
    Runner,
    Runner.of({
      moveDefaults,
      check,
      begin,
      runner: runnerOf(cloud),
      port: freePort,
      host,
    }),
  );
