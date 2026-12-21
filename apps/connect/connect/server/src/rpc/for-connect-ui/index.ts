import { Effect, Queue, Stream } from 'effect';
import {
  ConnectServerForConnectUi,
  PATH,
  Refused,
  VERSION,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type {
  AppSeen,
  AppsSeen,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { LiveInstance } from '@kestack/kabuki/types';
import { route } from '@kestack/rpc-toolkit/rpc/websocket';
import { about } from '../../about.ts';
import type { AppsSeenHere, Server } from '../../actor-server/index.ts';
import { AppKeys } from '../../services/app-keys/contract/index.ts';

const NONE = { apps: [], leftBehind: [] } as const;

type AppsHere = LiveInstance<typeof Server>['children']['apps'];

const NOT_MET = 'Connect has not met Cloud yet';

export const handlersForConnectUi = ({
  name,
  key,
  server,
}: {
  readonly name: string;
  readonly key: string;
  readonly server: LiveInstance<typeof Server>;
}) =>
  route(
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
                (key) => ({ _tag: 'Updating', to: status.to, key }),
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
        const appsNow = (): AppsHere => server.children.apps;
        const seenBy = (apps: AppsHere): Stream.Stream<AppsSeenHere> =>
          apps === undefined
            ? Stream.succeed(NONE)
            : Stream.unwrap(
                Effect.map(apps.operations.apps(), Stream.fromQueue),
              ).pipe(Stream.catch(() => Stream.empty));
        return {
          About: () => Effect.succeed({ ...about, version: VERSION }),
          Hello: () => Effect.succeed(`Hello from ${name}`),
          Apps: () =>
            Stream.callback<AppsHere>((queue) =>
              Effect.acquireRelease(
                Effect.sync(() => {
                  const offer = () => void Queue.offerUnsafe(queue, appsNow());
                  offer();
                  return server.subscribe(offer);
                }),
                (leave) => Effect.sync(leave),
              ),
            ).pipe(
              Stream.changes,
              Stream.switchMap((apps) =>
                seenBy(apps).pipe(Stream.mapEffect(seen)),
              ),
            ),
          CheckWithCloud: () => {
            const apps = appsNow();
            return apps === undefined
              ? Effect.void
              : apps.operations
                  .checkWithCloud()
                  .pipe(Effect.timeout('10 seconds'), Effect.ignore);
          },
          DeleteData: ({ id }) => {
            const apps = appsNow();
            return apps === undefined
              ? Effect.fail(new Refused({ why: NOT_MET }))
              : apps.operations.deleteData({ id }).pipe(
                  Effect.timeout('1 minute'),
                  Effect.mapError(
                    (error) =>
                      new Refused({
                        why: error._tag === 'Refused' ? error.why : NOT_MET,
                      }),
                  ),
                );
          },
        };
      }),
    ),
    { path: PATH, key },
  );
