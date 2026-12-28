import { Effect } from 'effect';
import { AppsCalls } from '@kestack/connect-contracts/cloud-server/for-connect-ui';
import type { AppOnComputer } from '@kestack/connect-contracts/cloud-server/for-connect-ui';
import { appsFor } from '@kestack/connect-releases';
import type { ReleasedApp } from '@kestack/connect-releases';
import { Computers } from '../../../services/computers/contract/index.ts';
import { Releases } from '../../../services/releases/contract/index.ts';
import { userId } from '../shared/index.ts';
import { appsAdded, onRelease, refused, releasedAt } from './shared.ts';

const appInfo = ({ id, name, icon, description }: ReleasedApp) => ({
  id,
  name,
  icon,
  description,
});

const setApp = (
  state: AppOnComputer['state'],
  {
    computerId,
    appId,
  }: { readonly computerId: string; readonly appId: string },
) =>
  Effect.gen(function* () {
    yield* (yield* Computers)
      .setApp({ userId: yield* userId, computerId, app: appId, state })
      .pipe(Effect.mapError(refused));
  });

export const appsHandlers = AppsCalls.toLayer({
  'Apps.Get': () =>
    Effect.gen(function* () {
      const user = yield* userId;
      const releases = yield* Releases;
      const yours = yield* onRelease(user);
      const { added, running } = yield* appsAdded(user);
      const latest = yield* releases.latest;
      const { now, afterUpdate } = appsFor({
        yours,
        latest,
        added: yield* releases.appsOf(user, added),
        running,
      });
      return {
        now: yield* Effect.forEach(
          now,
          ({ update, ...app }) =>
            Effect.map(
              releasedAt(
                update === null
                  ? app
                  : (latest.apps.find(({ id }) => id === app.id) ?? app),
              ),
              (released) => ({
                ...appInfo(app),
                serverSha256: app.server,
                ui: releases.download(app.ui),
                ...(update === null ? {} : { update }),
                ...released,
              }),
            ),
          { concurrency: 'unbounded' },
        ),
        afterUpdate: afterUpdate.map(appInfo),
      };
    }),
  'Apps.Add': ({ computerId, appId }) =>
    Effect.gen(function* () {
      const user = yield* userId;
      yield* onRelease(user);
      const { added } = yield* appsAdded(user);
      if (!added.includes(appId))
        yield* (yield* Releases)
          .pickApp(user, appId)
          .pipe(Effect.mapError(refused));
      yield* (yield* Computers)
        .addApp({ userId: user, computerId, app: appId, local: null })
        .pipe(Effect.mapError(refused));
    }),
  'Apps.Update': ({ appId }) =>
    Effect.gen(function* () {
      const user = yield* userId;
      yield* onRelease(user);
      yield* (yield* Releases)
        .updateApp(user, appId)
        .pipe(Effect.mapError(refused));
    }),
  'Apps.Start': (which) => setApp('Running', which),
  'Apps.Stop': (which) => setApp('Stopped', which),
  'Apps.Remove': ({ computerId, appId }) =>
    Effect.gen(function* () {
      yield* (yield* Computers)
        .removeApp({ userId: yield* userId, computerId, app: appId })
        .pipe(Effect.mapError(refused));
    }),
});
