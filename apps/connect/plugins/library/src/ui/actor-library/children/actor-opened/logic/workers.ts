import { Effect } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { Plugin } from '@kestack/connect-plugin/ui';
import type {
  Cuts,
  Summary,
  Transcript,
  Version,
} from '../../../../../actions.ts';
import { LibraryPlugin } from '../../../../../plugin.ts';
import { Offline } from '../../../../services/offline/contract/index.ts';
import { whereOfKey } from '../../../logic/shared/index.ts';
import { copyKeysPlaying, type OpenedShape } from './shared/index.ts';

const library = Plugin.client(LibraryPlugin);

const why = 'Couldn’t reach its Computer.';

interface Reading<Args, Value> {
  readonly args: Args;
  readonly set: (value: Value | null) => Effect.Effect<void>;
}

interface Asked {
  readonly computer: string;
  readonly id: string;
}

export const readSummary = ({
  args: { computer, id },
  set,
}: Reading<Asked, Summary>) =>
  id === ''
    ? set(null)
    : library
        .on(computer)
        .item_summary({ id })
        .pipe(
          Effect.orElseSucceed(() => ({
            id,
            ready: false,
            why,
            overview: '',
            points: [],
            chapters: [],
          })),
          Effect.flatMap(set),
        );

export const readTranscript = ({
  args: { computer, id, version },
  set,
}: Reading<Asked & { readonly version: Version }, Transcript>) =>
  id === ''
    ? set(null)
    : library
        .on(computer)
        .item_transcript({ id, version })
        .pipe(
          Effect.orElseSucceed(() => ({
            id,
            version,
            ready: false,
            why,
            language: null,
            lines: [],
          })),
          Effect.flatMap(set),
        );

export const readCuts = ({
  args: { computer, id },
  set,
}: Reading<Asked, Cuts>) =>
  id === ''
    ? set(null)
    : library
        .on(computer)
        .item_cuts({ id })
        .pipe(
          Effect.orElseSucceed(() => ({ id, ready: false, cuts: [] })),
          Effect.flatMap(set),
        );

export const workers: WorkersOf<typeof OpenedShape> = {
  opening: {
    each: copyKeysPlaying,
    run: (self, key) =>
      Effect.gen(function* () {
        const offline = yield* Offline;
        const src = yield* Effect.acquireRelease(
          offline.open({ computer: whereOfKey(key).computer, key }),
          offline.close,
        );
        yield* self.send({ _tag: 'CopyOpened', key, src });
        return yield* Effect.never;
      }).pipe(
        Effect.scoped,
        Effect.catchTag('OfflineFailed', () =>
          self.send({ _tag: 'CopyBroken', key }),
        ),
      ),
  },
};
