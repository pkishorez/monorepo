import { Effect, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { Versions } from '../../../../../../../../../../services/versions/contract/index.ts';
import type { VersionShape } from './shared/index.ts';

export const workers: WorkersOf<typeof VersionShape> = {
  seen: {
    run: (self) =>
      Effect.flatMap(Versions, ({ seen }) =>
        Stream.runForEach(seen, (found) =>
          self.send({ _tag: 'Found', ...found }),
        ),
      ),
  },
};
