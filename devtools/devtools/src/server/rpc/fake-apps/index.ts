import { Effect, Stream } from 'effect';

import { Kabuki } from '../../kabuki/index.js';
import { FakeAppsRpc } from '../contract/index.js';

export const fakeAppsRpcLive = FakeAppsRpc.toLayer(
  Effect.gen(function* () {
    const { fakeApps, changes } = yield* Kabuki;
    return {
      WatchFakeApps: () => changes,
      StartFakeApp: ({ folder }) =>
        Stream.unwrap(
          Effect.map(
            fakeApps.operations.startFakeApp({ folder }),
            Stream.fromQueue,
          ),
        ).pipe(Stream.catchTag('Stopped', Stream.die)),
      StopFakeApp: ({ folder }) =>
        fakeApps.operations
          .stopFakeApp({ folder })
          .pipe(Effect.catchTag('Stopped', Effect.die)),
    };
  }),
);
