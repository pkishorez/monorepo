import { Effect } from 'effect';
import {
  LocalAppsCalls,
  Refused,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { LocalApps } from '../../services/local-apps/contract/index.ts';
import { notReady } from './shared.ts';
import type { RunningServer } from './shared.ts';

export const localAppsHandlers = (server: RunningServer) => {
  const asked = (appId: string, operation: 'reload' | 'stop') =>
    Effect.suspend((): Effect.Effect<void, Refused> => {
      const found = server.children.apps?.child('localApps', appId);
      return found === undefined
        ? Effect.fail(
            new Refused({
              why: `${appId} is not a Local App on this Computer`,
            }),
          )
        : Effect.mapError(found.operations[operation](), notReady);
    });
  const refused = ({ message }: { readonly message: string }) =>
    new Refused({ why: message });
  return LocalAppsCalls.toLayer(
    Effect.map(LocalApps, ({ made, create }) => ({
      'LocalApps.Get': () =>
        Effect.mapBoth(made, {
          onFailure: refused,
          onSuccess: (made) => ({ made }),
        }),
      'LocalApps.Create': ({ app }) =>
        Effect.mapBoth(create(app), {
          onFailure: refused,
          onSuccess: (folder) => ({ folder }),
        }),
      'LocalApps.Reload': ({ appId }) => asked(appId, 'reload'),
      'LocalApps.Stop': ({ appId }) => asked(appId, 'stop'),
    })),
  );
};
