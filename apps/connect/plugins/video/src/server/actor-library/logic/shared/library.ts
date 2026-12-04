import { Array as Arr, Effect, Stream } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import type { VideoTable } from '../../../db/index.ts';
import { Library } from '../../capabilities/library/contract/index.ts';
import { records } from './records.ts';
import type { LibraryShape } from './shape.ts';

const sameKeys = Arr.makeEquivalence((a: string, b: string) => a === b);

export const libraryOf = (self: SelfOf<typeof LibraryShape>) =>
  Effect.map(Effect.context<VideoTable>(), (table) => {
    const over = <A, E>(effect: Effect.Effect<A, E, VideoTable>) =>
      Effect.provideContext(effect, table);
    return Library.of({
      queue: records.queue.pipe(Stream.provideContext(table)),
      video: (id) => over(records.found(id)),
      update: (id, change) =>
        over(Effect.asVoid(records.whileActive(id, change))),
      say: (id, step, text, label) =>
        over(records.say(id, step, text, label ?? null)),
      detail: (id, patch) => over(records.setDetail(id, patch)),
      finished: (id) => over(records.finished(id)),
      failed: (id, step, message) => over(records.failed(id, step, message)),
      clips: self.changes.pipe(
        Stream.map(({ model }) =>
          model.clips
            .filter(({ outcome }) => outcome === null)
            .map(({ key }) => key),
        ),
        Stream.changesWith(sameKeys),
      ),
      clipped: (key, outcome) => self.send({ _tag: 'ClipMade', key, outcome }),
    });
  });
