import { Effect } from 'effect';
import { ReleaseCalls } from '@kestack/connect-contracts/cloud-server/for-connect-ui';
import { hasNewConnect, restartsOfConnect } from '@kestack/connect-releases';
import { Releases } from '../../../services/releases/contract/index.ts';
import { userId } from '../shared/index.ts';
import { appsAdded, onRelease, releasedAt } from './shared.ts';

export const releaseHandlers = ReleaseCalls.toLayer({
  'Release.Get': () =>
    Effect.gen(function* () {
      const user = yield* userId;
      const yours = yield* onRelease(user);
      const releases = yield* Releases;
      const latest = yield* releases.latest;
      if (!hasNewConnect(yours, latest))
        return { update: null, ...(yield* releasedAt(yours.connect)) };
      const { running } = yield* appsAdded(user);
      return {
        update: {
          changed: ['Connect'],
          restarts: restartsOfConnect(
            yours,
            latest,
            yield* releases.appsOf(user, running),
          ),
        },
        ...(yield* releasedAt(latest.connect)),
      };
    }),
  'Release.Update': () =>
    Effect.gen(function* () {
      yield* (yield* Releases).updateConnect(yield* userId);
    }),
});
