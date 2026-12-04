import { Cause, Effect, Stream } from 'effect';
import { type Directory, Plugin } from '@kestack/connect-plugin';
import type { WorkersOf } from '@kestack/kabuki/types';
import { freeLeftRunning, stored } from './operations/index.ts';
import type { BotShape } from './shared/index.ts';

export const opening: WorkersOf<typeof BotShape, 'Opening'> = {
  free: {
    run: (self) =>
      Effect.gen(function* () {
        yield* stored(freeLeftRunning);
        yield* self.send({ _tag: 'Wrote' });
        yield* self.send({ _tag: 'Opened' });
      }).pipe(
        Effect.catchCause((cause) =>
          Cause.hasInterruptsOnly(cause)
            ? Effect.void
            : self.send({ _tag: 'OpenFailed', why: Cause.pretty(cause) }),
        ),
      ),
  },
};

export const data = {
  directory: {
    read: ({
      set,
    }: {
      readonly set: (directory: Directory) => Effect.Effect<void>;
    }) =>
      Effect.flatMap(Plugin.directory, (directory) =>
        Stream.runForEach(directory, set),
      ),
  },
};
