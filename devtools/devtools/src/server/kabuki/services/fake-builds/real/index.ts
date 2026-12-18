import { realpath, rm } from 'node:fs/promises';

import { Effect, Layer } from 'effect';

import { FakeBuilds } from '../contract/index.js';
import { build } from './build.js';
import { find } from './find.js';

export const fakeBuildsLayer = Layer.succeed(FakeBuilds)({
  find,
  resolve: (folder) =>
    Effect.promise(() => realpath(folder).catch(() => folder)),
  build,
  discard: (files) =>
    Effect.promise(() => rm(files, { recursive: true, force: true })),
});
