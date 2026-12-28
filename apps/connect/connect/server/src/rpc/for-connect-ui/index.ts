import { Effect, Stream } from 'effect';
import {
  ConnectServerForConnectUi,
  PATH,
  Refused,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type {
  AppSeen,
  AppsSeen,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { LiveInstance } from '@kestack/kabuki/types';
import { server as serve } from '@kestack/rpc-toolkit/rpc/websocket/long-running';
import { appsHere } from '../../actor-server/index.ts';
import type { AppsSeenHere, Server } from '../../actor-server/index.ts';
import { AppKeys } from '../../services/app-keys/contract/index.ts';

const NOT_READY = 'Connect is stopping';

export const handlersForConnectUi = ({
  key,
  server,
}: {
  readonly key: string;
  readonly server: LiveInstance<typeof Server>;
}) =>
  serve(
    ConnectServerForConnectUi,
    ConnectServerForConnectUi.toLayer(
      Effect.gen(function* () {
        const keys = yield* AppKeys;
        const keyed = (
          id: string,
          status: AppsSeenHere['apps'][number]['status'],
        ): Effect.Effect<AppSeen['status']> => {
          switch (status._tag) {
            case 'Running':
              return Effect.map(
                keys.key({ id, start: status.start }),
                (key) => ({ _tag: 'Running', key }),
              );
            case 'Updating':
              return Effect.map(
                keys.key({ id, start: status.start }),
                (key) => ({ _tag: 'Updating', key }),
              );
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
          'Cloud.Check': () =>
            server.operations
              .checkWithCloud()
              .pipe(Effect.timeout('10 seconds'), Effect.ignore),
          'Apps.DeleteData': ({ appId }) => {
            const { apps } = server.children;
            return apps === undefined
              ? Effect.fail(new Refused({ why: NOT_READY }))
              : apps.operations.deleteData({ id: appId }).pipe(
                  Effect.timeout('1 minute'),
                  Effect.mapError(
                    (error) =>
                      new Refused({
                        why: error._tag === 'Refused' ? error.why : NOT_READY,
                      }),
                  ),
                );
          },
        };
      }),
    ),
    { path: PATH, key },
  );
