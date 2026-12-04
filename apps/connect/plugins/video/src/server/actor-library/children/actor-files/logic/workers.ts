import { Effect } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { Disk } from '../../../../services/disk/contract/index.ts';
import { filesOf } from '../../../logic/shared/index.ts';
import type { FilesShape } from './shared/index.ts';

export const workers: WorkersOf<typeof FilesShape> = {
  remove: {
    each: ({ props }) => props.removing,
    run: (self, id) =>
      Effect.gen(function* () {
        const disk = yield* Disk;
        const files = filesOf(id);
        yield* disk.remove(files.work);
        yield* disk.remove(files.assets);
        yield* self.send({ _tag: 'Removed', id });
      }),
  },
};
