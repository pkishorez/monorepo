import { Duration, Effect } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import { ConnectProcess } from '../../../services/connect-process/contract/index.ts';
import { whyOf } from '../../shared/index.ts';
import type { ConnectShape } from './shape.ts';
import { restartWaitOf } from './shared/index.ts';

export const run = (self: SelfOf<typeof ConnectShape>) =>
  Effect.gen(function* () {
    const { model } = yield* self.get;
    const { ended } = yield* (yield* ConnectProcess).start({
      file: model.file,
      env: { LAUNCHER_URL: model.launcher, LAUNCHER_KEY: model.key },
    });
    yield* self.send({ _tag: 'Started' });
    return yield* ended;
  }).pipe(
    Effect.catchCause((cause) => Effect.succeed(whyOf(cause))),
    Effect.flatMap((why) => self.send({ _tag: 'Ended', why })),
  );

export const restart = (self: SelfOf<typeof ConnectShape, 'Failed'>) =>
  Effect.gen(function* () {
    yield* Effect.sleep(Duration.millis(restartWaitOf(yield* self.get)));
    yield* self.send({ _tag: 'RestartDue' });
  });
