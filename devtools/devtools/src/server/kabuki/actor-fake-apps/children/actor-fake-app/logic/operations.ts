import { Effect, Stream } from 'effect';
import type { OperationsOf } from '@kestack/kabuki/types';

import { ShotsError, sizes } from '../../../../../rpc/contract/index.js';
import { Shots } from '../../../../services/shots/contract/index.js';
import type { FakeAppShape } from './shared/index.js';

const refused = ({ message }: { readonly message: string }) =>
  new ShotsError({ message });

export const operations = {
  getStories: (self) =>
    Effect.gen(function* () {
      const shots = yield* Shots;
      const { model } = yield* self.get;
      return yield* Effect.mapError(
        shots.stories({ url: model.app.url }),
        refused,
      );
    }),
  takeShots: (self, { story, scale, tabs, saveTo, ...given }) =>
    Effect.gen(function* () {
      const shots = yield* Shots;
      const { model } = yield* self.get;
      return yield* shots
        .take({
          url: model.app.url,
          folder: saveTo ?? `${model.app.folder}/.shots`,
          sizes: given.sizes ?? sizes,
          story,
          atOnce: tabs,
          scale,
        })
        .pipe(
          Stream.mapError(refused),
          Stream.toQueue({ capacity: 'unbounded' }),
        );
    }),
} satisfies OperationsOf<typeof FakeAppShape>;
