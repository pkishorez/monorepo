import { Effect } from 'effect';
import {
  AppDataCalls,
  Refused,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { notReady } from './shared.ts';
import type { RunningServer } from './shared.ts';

export const appDataHandlers = (server: RunningServer) =>
  AppDataCalls.toLayer({
    'AppData.Delete': ({ appId }) => {
      const { apps } = server.children;
      return apps === undefined
        ? Effect.fail(notReady())
        : apps.operations.deleteData({ id: appId }).pipe(
            Effect.timeout('1 minute'),
            Effect.mapError((error) =>
              error._tag === 'Refused'
                ? new Refused({ why: error.why })
                : notReady(),
            ),
          );
    },
  });
