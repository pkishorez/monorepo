import { Effect, Stream } from 'effect';

import { Kabuki } from '../../kabuki/index.js';
import { FakeAppsRpc } from '../contract/index.js';

export const fakeAppsRpcLive = FakeAppsRpc.toLayer(
  Effect.gen(function* () {
    const { fakeApps, known } = yield* Kabuki;
    return {
      WatchFakeApps: () => known,
      StartFakeApp: (given) =>
        Stream.unwrap(
          Effect.map(fakeApps.operations.startFakeApp(given), Stream.fromQueue),
        ).pipe(Stream.catchTag('Stopped', Stream.die)),
      StopFakeApp: ({ folder }) =>
        fakeApps.operations
          .stopFakeApp({ folder })
          .pipe(Effect.catchTag('Stopped', Effect.die)),
      ForgetRecentFakeApp: ({ folder }) =>
        fakeApps.operations
          .forgetRecent({ folder })
          .pipe(Effect.catchTag('Stopped', Effect.die)),
    };
  }),
);
