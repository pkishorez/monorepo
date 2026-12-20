import { Effect, Stream } from 'effect';

import { Kabuki } from '../../kabuki/index.js';
import { FakeAppsRpc } from '../contract/index.js';

export const fakeAppsRpcLive = FakeAppsRpc.toLayer(
  Effect.gen(function* () {
    const { fakeApps, known } = yield* Kabuki;
    return {
      WatchFakeApps: () =>
        Stream.unwrap(Effect.as(fakeApps.operations.locate({}), known)).pipe(
          Stream.catchTag('Stopped', Stream.die),
        ),
      StartFakeApp: (given) =>
        Stream.unwrap(
          Effect.map(fakeApps.operations.startFakeApp(given), Stream.fromQueue),
        ).pipe(Stream.catchTag('Stopped', Stream.die)),
      AddFakeApp: ({ folder }) =>
        fakeApps.operations
          .addFakeApp({ folder })
          .pipe(Effect.catchTag('Stopped', Effect.die)),
      RemoveFakeApp: ({ id }) =>
        fakeApps.operations
          .removeFakeApp({ id })
          .pipe(Effect.catchTag('Stopped', Effect.die)),
    };
  }),
);
