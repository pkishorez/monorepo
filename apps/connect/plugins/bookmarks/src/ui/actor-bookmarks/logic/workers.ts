import { Effect, Stream } from 'effect';
import { Phone } from '@kestack/connect-plugin/ui';
import type { WorkersOf } from '@kestack/kabuki/types';
import {
  type BookmarksShape,
  settlingOf,
  sharedReadyOf,
} from './shared/index.ts';

export const workers: WorkersOf<typeof BookmarksShape> = {
  settling: {
    each: settlingOf,
    run: (self, place) => self.send({ _tag: 'Settled', place }),
  },
  hearing: {
    run: (self) =>
      Effect.flatMap(Phone, (phone) =>
        Stream.runForEach(phone.links, ({ id, url }) =>
          self.send({ _tag: 'LinkShared', id, url }),
        ),
      ),
  },
  sharing: {
    each: sharedReadyOf,
    run: (self, id) => self.send({ _tag: 'SharedSaving', id }),
  },
};
