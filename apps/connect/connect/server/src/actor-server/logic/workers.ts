import { Effect } from 'effect';
import type { SelfOf, WorkersOf } from '@kestack/kabuki/types';
import { Cloud } from '../../services/cloud/contract/index.ts';
import { Launcher } from '../../services/launcher/contract/index.ts';
import type { ServerShape } from './shared/index.ts';

type Self = SelfOf<typeof ServerShape>;

const AGAIN = '2 seconds';

const wait = (tries: number) =>
  tries === 0 ? Effect.void : Effect.sleep(AGAIN);

const orElse = <B, R2>(instead: Effect.Effect<B, never, R2>) =>
  Effect.catchCause((cause) => Effect.andThen(Effect.logDebug(cause), instead));

const meetCloud = (self: Self) =>
  Effect.gen(function* () {
    yield* wait((yield* self.get).model.tries.cloud);
    const part = yield* (yield* Cloud).about;
    yield* self.send({ _tag: 'CloudReached', part });
  }).pipe(orElse(self.send({ _tag: 'CloudNotReached' })));

const meetLauncher = (self: Self) =>
  Effect.gen(function* () {
    yield* wait((yield* self.get).model.tries.launcher);
    const part = yield* (yield* Launcher).about;
    yield* self.send({ _tag: 'LauncherReached', part });
  }).pipe(orElse(self.send({ _tag: 'LauncherNotReached' })));

const reportReady = (self: Self) =>
  Effect.gen(function* () {
    yield* wait((yield* self.get).model.tries.ready);
    yield* (yield* Launcher).reportReady;
    yield* self.send({ _tag: 'ReadyReported' });
  }).pipe(orElse(self.send({ _tag: 'ReadyNotReported' })));

export const workers: WorkersOf<typeof ServerShape> = {
  cloud: {
    each: ({ model }) => (model.cloud === null ? [`${model.tries.cloud}`] : []),
    run: meetCloud,
  },
  launcher: {
    each: ({ model }) =>
      model.launcher === null ? [`${model.tries.launcher}`] : [],
    run: meetLauncher,
  },
  ready: {
    each: ({ model }) =>
      model.launcher === null || model.launcherKnowsReady
        ? []
        : [`${model.tries.ready}`],
    run: reportReady,
  },
};
