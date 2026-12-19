import { Duration, Effect } from 'effect';
import type { SelfOf, WorkersOf } from '@kestack/kabuki/types';
import { ConnectProcess } from '../../../../services/connect-process/contract/index.ts';
import { whyOf } from '../../../logic/shared/index.ts';
import type { ConnectShape } from './shared/index.ts';

const LONGEST_WAIT = Duration.toMillis('1 hour');

const run = (self: SelfOf<typeof ConnectShape>) =>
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

const restart = (self: SelfOf<typeof ConnectShape, 'Failed'>) =>
  Effect.gen(function* () {
    const { model, state } = yield* self.get;
    yield* Effect.sleep(
      Duration.millis(
        Math.min(model.restartAfter * 4 ** (state.tries - 1), LONGEST_WAIT),
      ),
    );
    yield* self.send({ _tag: 'RestartDue' });
  });

export const workers: WorkersOf<typeof ConnectShape> = {
  run: {
    each: ({ state }) => (state._tag === 'Failed' ? [] : [`${state.tries}`]),
    run,
  },
};

export const failedWorkers: WorkersOf<typeof ConnectShape, 'Failed'> = {
  restart: { run: restart },
};
