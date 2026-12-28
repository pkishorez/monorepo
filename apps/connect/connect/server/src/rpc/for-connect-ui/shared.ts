import { Effect } from 'effect';
import { Refused } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { LiveInstance } from '@kestack/kabuki/types';
import type { Server } from '../../actor-server/index.ts';

export const notReady = () => new Refused({ why: 'Connect is stopping' });

export type RunningServer = LiveInstance<typeof Server>;

const PATIENCE = '1 minute';

export const answered = <A>(
  work: Effect.Effect<A, { readonly _tag: string; readonly why?: string }>,
) =>
  work.pipe(
    Effect.timeout(PATIENCE),
    Effect.mapError((error) =>
      'why' in error && error.why !== undefined
        ? new Refused({ why: error.why })
        : notReady(),
    ),
  );
