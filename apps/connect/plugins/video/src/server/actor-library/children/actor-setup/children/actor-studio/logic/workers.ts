import { Effect, Stream } from 'effect';
import { Library } from '../../../../../capabilities/library/contract/index.ts';

export const reads = {
  queue: {
    read: ({
      set,
    }: {
      readonly set: (ids: ReadonlyArray<string>) => Effect.Effect<void>;
    }) =>
      Effect.flatMap(Library, (library) =>
        Stream.runForEach(library.queue, set),
      ),
  },
  clips: {
    read: ({
      set,
    }: {
      readonly set: (keys: ReadonlyArray<string>) => Effect.Effect<void>;
    }) =>
      Effect.flatMap(Library, (library) =>
        Stream.runForEach(library.clips, set),
      ),
  },
};
