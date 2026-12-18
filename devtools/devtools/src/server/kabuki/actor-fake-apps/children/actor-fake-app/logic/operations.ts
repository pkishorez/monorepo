import { Effect, Stream } from 'effect';
import type { OperationsOf } from '@kestack/kabuki/types';

import { ShotsError, sizes } from '../../../../../rpc/contract/index.js';
import { Shots } from '../../../../services/shots/contract/index.js';
import type { FakeAppShape } from './shared/index.js';
import { takeAndKeep, takeInto } from './take.js';

const refused = ({ message }: { readonly message: string }) =>
  new ShotsError({ message });

export const operations = {
  beginShots: (self, asked) =>
    Effect.asVoid(self.send({ _tag: 'Asked', ...asked })),
  endShots: (self) => Effect.asVoid(self.send({ _tag: 'EndAsked' })),
  getStories: (self) =>
    Effect.gen(function* () {
      const shots = yield* Shots;
      const { model } = yield* self.get;
      return yield* Effect.mapError(
        shots.stories({ url: model.app.url }),
        refused,
      );
    }),
  takeShots: (self, { story, scale, tabs, saveTo, ...given }) => {
    const wanted = { sizes: given.sizes ?? sizes, story, atOnce: tabs, scale };
    return (
      saveTo === undefined
        ? takeAndKeep(self, wanted).pipe(
            Stream.ensuring(self.send({ _tag: 'Left' })),
          )
        : takeInto(self, { ...wanted, folder: saveTo })
    ).pipe(Stream.mapError(refused), Stream.toQueue({ capacity: 'unbounded' }));
  },
} satisfies OperationsOf<typeof FakeAppShape>;
