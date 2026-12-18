import { Effect, Schedule } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { Cloud } from '../../services/cloud/contract/index.ts';
import { Launcher } from '../../services/launcher/contract/index.ts';
import type { ServerShape } from './shared/index.ts';

const AGAIN = Schedule.spaced('2 seconds');

export const workers: WorkersOf<typeof ServerShape> = {
  cloud: {
    run: (self) =>
      Effect.gen(function* () {
        const { name, version } = yield* (yield* Cloud).about.pipe(
          Effect.retry(AGAIN),
          Effect.orDie,
        );
        yield* self.send({ _tag: 'CloudReached', part: { name, version } });
      }),
  },
  launcher: {
    run: (self) =>
      Effect.gen(function* () {
        const { name, version } = yield* (yield* Launcher).about.pipe(
          Effect.retry(AGAIN),
          Effect.orDie,
        );
        yield* self.send({ _tag: 'LauncherReached', part: { name, version } });
      }),
  },
};
