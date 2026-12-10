import { Effect, Stream } from 'effect';
import { Phone } from '@kestack/connect-plugin/ui';
import type { WorkersOf } from '@kestack/kabuki/types';
import {
  outdatedOf,
  refreshingOf,
  settlingOf,
  sharedReadyOf,
  type VideoShape,
} from './shared/index.ts';

export const workers: WorkersOf<typeof VideoShape> = {
  settling: {
    each: settlingOf,
    run: (self, place) => self.send({ _tag: 'Settled', place }),
  },
  refreshing: {
    each: refreshingOf,
    run: (self, stamp) => self.send({ _tag: 'Refreshed', stamp }),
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
    run: (self, id) => self.send({ _tag: 'SharedPicked', id }),
  },
  tidying: {
    each: outdatedOf,
    run: (self, key) => self.send({ _tag: 'CopyOutdated', key }),
  },
};
