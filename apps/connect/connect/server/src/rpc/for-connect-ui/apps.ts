import { Effect, Stream } from 'effect';
import { AppsCalls } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type {
  AppSeen,
  AppsSeen,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { appsHere } from '../../actor-server/index.ts';
import type { AppsSeenHere } from '../../actor-server/index.ts';
import { AppKeys } from '../../services/app-keys/contract/index.ts';
import type { RunningServer } from './shared.ts';

type StatusHere = AppsSeenHere['apps'][number]['status'];

export const appsHandlers = (server: RunningServer) =>
  AppsCalls.toLayer(
    Effect.gen(function* () {
      const keys = yield* AppKeys;
      const keyed = (
        id: string,
        status: StatusHere,
      ): Effect.Effect<AppSeen['status']> => {
        switch (status._tag) {
          case 'Running':
            return Effect.map(keys.key({ id, start: status.start }), (key) => ({
              _tag: 'Running',
              key,
            }));
          case 'Updating':
            return Effect.map(keys.key({ id, start: status.start }), (key) => ({
              _tag: 'Updating',
              key,
              problem: status.problem,
            }));
          default:
            return Effect.succeed(status);
        }
      };
      const seen = ({ apps, leftBehind }: AppsSeenHere) =>
        Effect.map(
          Effect.forEach(apps, (app) =>
            Effect.map(keyed(app.id, app.status), (status) => ({
              ...app,
              status,
            })),
          ),
          (keyedApps): AppsSeen => ({ apps: keyedApps, leftBehind }),
        );
      return {
        'Apps.Watch': () => Stream.mapEffect(appsHere(server), seen),
      };
    }),
  );
