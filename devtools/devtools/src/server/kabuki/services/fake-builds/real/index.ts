import { realpath, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';

import { Effect, Layer, Stream } from 'effect';
import { Folder } from '@kestack/cli-platform';

import { FakeBuilds } from '../contract/index.js';
import { build } from './build.js';
import { find } from './find.js';
import { where } from './where.js';

export const fakeBuildsLayer = Layer.effect(FakeBuilds)(
  Effect.map(Folder, (place) => {
    const at = (id: string) => Effect.orDie(place.path(`builds/${id}`));
    return {
      find,
      resolve: (folder) =>
        Effect.promise(() => realpath(folder).catch(() => folder)),
      where,
      build: ({ folder, id, base }) =>
        Stream.unwrap(
          Effect.map(at(id), (into) => build({ folder, base, into })),
        ),
      built: (id) =>
        Effect.flatMap(at(id), (files) =>
          Effect.promise(() =>
            stat(join(files, 'index.html')).then(
              ({ mtimeMs }) => ({ files, builtAt: mtimeMs }),
              () => undefined,
            ),
          ),
        ),
      discard: (id) =>
        Effect.flatMap(at(id), (files) =>
          Effect.promise(() => rm(files, { recursive: true, force: true })),
        ),
    };
  }),
);
