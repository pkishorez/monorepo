import { Effect } from 'effect';
import { Plugin } from '@kestack/connect-plugin';
import type { WorkersOf } from '@kestack/kabuki/types';
import { Library } from '../../../../../../../../capabilities/library/contract/index.ts';
import { Lanes } from '../../../../capabilities/lanes/contract/index.ts';
import { bytesOf } from '../../../../logic/shared/index.ts';
import type { ClipShape } from '../shared/index.ts';
import { makeClip } from './clip.ts';

export const workers: WorkersOf<typeof ClipShape> = {
  make: {
    run: (self) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        const { id, n } = model;
        const library = yield* Library;
        const lanes = yield* Lanes;
        const { ref } = yield* Plugin.assets;
        const made = yield* lanes
          .take('heavy')(makeClip(id, n, ref))
          .pipe(Effect.result);
        yield* library.clipped(
          `${id}/${n}`,
          made._tag === 'Success'
            ? { _tag: 'Made', clip: made.success, bytes: yield* bytesOf(id) }
            : { _tag: 'Refused', error: made.failure },
        );
      }),
  },
};
