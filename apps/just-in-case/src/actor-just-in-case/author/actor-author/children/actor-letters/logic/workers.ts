import { Effect, Stream } from 'effect';
import { Time } from '../../../../../../services/time/contract/index.ts';

export const data = {
  now: {
    read: ({ set }: { readonly set: (now: number) => Effect.Effect<void> }) =>
      Effect.flatMap(Time, ({ changes }) => Stream.runForEach(changes, set)),
  },
};
