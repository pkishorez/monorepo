import { Effect, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { Cloud } from '../../../../services/cloud/contract/index.ts';
import { Tabs } from '../../../../services/tabs/contract/index.ts';
import type { AccountShape } from './shared/index.ts';

export const workers: WorkersOf<typeof AccountShape> = {
  listing: {
    run: (self) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        const cloud = yield* Cloud;
        yield* Stream.runForEach(cloud.listing(model.id), (listing) =>
          self.send(
            listing._tag === 'Listed'
              ? {
                  _tag: 'ComputersListed',
                  computers: listing.computers,
                  plugins: listing.plugins,
                }
              : { _tag: 'CloudUnreachable', reason: listing.reason },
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
