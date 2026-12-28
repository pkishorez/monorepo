import { Effect } from 'effect';
import { CloudCalls } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { RunningServer } from './shared.ts';

export const cloudHandlers = (server: RunningServer) =>
  CloudCalls.toLayer({
    'Cloud.Check': () =>
      server.operations
        .checkWithCloud()
        .pipe(Effect.timeout('10 seconds'), Effect.ignore),
  });
