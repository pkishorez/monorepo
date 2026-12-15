import { Effect, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';

import { Projects } from '../../../../../../services/projects/contract/index.js';
import type { ShotsShape } from './shared/index.js';

export const workers: WorkersOf<typeof ShotsShape> = {
  take: {
    while: ({ model }) => model.running !== null,
    run: (self) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        if (model.running === null) return;
        const { root, branch, path, running } = model;
        const projects = yield* Projects;
        yield* projects
          .takeShots({
            root,
            branch,
            path,
            url: running.url,
            story: running.story,
          })
          .pipe(
            Stream.runForEach((event) =>
              self.send({ _tag: 'Happened', event }),
            ),
            Effect.map(() => ({ _tag: 'RunEnded' as const })),
            Effect.catch(({ message: problem }) =>
              Effect.succeed({ _tag: 'RunRefused' as const, problem }),
            ),
            Effect.flatMap((message) => self.send(message)),
          );
      }),
  },
};
