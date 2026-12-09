import { Effect, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { Computers } from '../../../../services/computers/contract/index.ts';
import { Tabs } from '../../../../services/tabs/contract/index.ts';
import type { AccountShape } from './shared/index.ts';

export const workers: WorkersOf<typeof AccountShape> = {
  computers: {
    run: (self) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        const { of } = yield* Computers;
        yield* Stream.runForEach(of(model.id), (listing) =>
          self.send(
            listing._tag === 'Listed'
              ? {
                  _tag: 'ComputersListed',
                  computers: listing.computers,
                  collection: listing.collection,
                }
              : { _tag: 'ComputersUnreachable', reason: listing.reason },
          ),
        );
      }),
  },
  remembered: {
    while: ({ model }) => model.tab === null,
    run: (self) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        const tab = yield* Effect.flatMap(Tabs, (tabs) => tabs.last(model.id));
        yield* self.send({ _tag: 'TabRemembered', tab });
      }),
  },
};
