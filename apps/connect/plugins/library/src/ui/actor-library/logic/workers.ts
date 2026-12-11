import { Effect, Stream } from 'effect';
import { Phone } from '@kestack/connect-plugin/ui';
import type { WorkersOf } from '@kestack/kabuki/types';
import { Address } from '../../services/address/contract/index.ts';
import {
  type LibraryShape,
  outdatedOf,
  ownerOf,
  sharedReadyOf,
  unkeptNotesOf,
  whereOfKey,
} from './shared/index.ts';

export const workers: WorkersOf<typeof LibraryShape> = {
  asking: {
    run: (self) =>
      Effect.flatMap(Address, (address) =>
        Stream.runForEach(address.asked, (url) =>
          url === null ? Effect.void : self.send({ _tag: 'LinkAsked', url }),
        ),
      ),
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
  noting: {
    each: unkeptNotesOf,
    run: (self, key) => self.send({ _tag: 'NotesMissed', ...ownerOf(key) }),
  },
  tidying: {
    each: outdatedOf,
    run: (self, key) =>
      self.send({
        _tag: 'CopyOutdated',
        computer: whereOfKey(key).computer,
        key,
      }),
  },
};
