import { Effect, Stream } from 'effect';
import { Storage } from '../../../../../../../../services/storage/contract/index.ts';
import { pageDoors } from '../../../../../logic/shared/index.ts';
import type { Kept } from './shared/index.ts';

type Setter<A> = { readonly set: (value: A) => Effect.Effect<void> };

export const data = {
  kept: {
    read: ({ set }: Setter<Kept>) =>
      Effect.flatMap(Storage, ({ kept }) => Stream.runForEach(kept, set)),
  },
  doors: pageDoors,
};
