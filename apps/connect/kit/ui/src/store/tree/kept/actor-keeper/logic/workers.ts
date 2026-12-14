import { Effect, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { Disk } from '../../services/disk/contract/index.js';
import type { KeeperShape } from './shared/index.js';

export const workers: WorkersOf<typeof KeeperShape> = {
  reach: {
    run: (self) =>
      Effect.flatMap(Disk, ({ reachable }) =>
        Stream.runForEach(Stream.changes(reachable), (online) =>
          self.send({ _tag: 'Reached', online }),
        ),
      ).pipe(
        Effect.catchCause(() => self.send({ _tag: 'Reached', online: false })),
      ),
  },
  clear: {
    each: ({ model }) => model.clearing,
    run: (self, key) =>
      Effect.flatMap(Disk, (disk) => disk.clear(key)).pipe(
        Effect.ensuring(Effect.ignore(self.send({ _tag: 'Cleared', key }))),
      ),
  },
};

export const scanning: WorkersOf<typeof KeeperShape, 'Scanning'> = {
  scan: {
    run: (self) =>
      Effect.flatMap(Disk, (disk) => disk.scan).pipe(
        Effect.catchCause(() => Effect.succeed({ found: [], left: [] })),
        Effect.flatMap((scan) =>
          self.send({ _tag: 'Scanned', found: scan.found, left: scan.left }),
        ),
      ),
  },
};

export const sweeping: WorkersOf<typeof KeeperShape, 'Sweeping'> = {
  sweep: {
    run: (self) =>
      Effect.flatMap(Disk, (disk) => disk.sweep).pipe(
        Effect.ensuring(Effect.ignore(self.send({ _tag: 'Swept' }))),
      ),
  },
};
